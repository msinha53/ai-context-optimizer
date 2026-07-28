import { ISmartContextGenerationService }        from '../../interfaces/smartcontext/ISmartContextGenerationService';
import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../interfaces/smartcontext/ISmartContextGenerator';
import { ILogger }                               from '../../models/ILogger';
import { ContextFile }                           from '../../models/context/ContextFile';
import { SmartContextRequest }                   from '../../models/smartcontext/SmartContextRequest';
import { SmartContextResult }                    from '../../models/smartcontext/SmartContextResult';
import { SmartContextFile }                      from '../../models/smartcontext/SmartContextFile';
import { SmartContextSection }                   from '../../models/smartcontext/SmartContextSection';
import { SmartContextSummary }                   from '../../models/smartcontext/SmartContextSummary';
import { SmartContextStatistics }                from '../../models/smartcontext/SmartContextStatistics';
import { SmartContextQualityScore }              from '../../models/smartcontext/SmartContextQualityScore';
import { ScoringResult }                         from '../../models/relevance/ScoringResult';
import { SmartContextCache }                     from './SmartContextCache';

/**
 * Coordinates all registered ISmartContextGenerator implementations to
 * produce per-file compact context representations.
 *
 * Open/Closed Principle
 * ──────────────────────
 * Adding a new generator requires injecting it into the constructor array
 * in extension.ts — ZERO changes inside this class.
 *
 * Performance
 * ───────────
 * All upstream pipeline data is consumed directly — nothing is recomputed.
 * Per-file results are individually cached by (prompt, path, assembledAt, intentVersion).
 * Never reads files from disk; never re-traverses the dependency graph.
 */
export class SmartContextGenerationService implements ISmartContextGenerationService {

    constructor(
        private readonly _generators: ISmartContextGenerator[],
        private readonly _cache:      SmartContextCache,
        private readonly _logger:     ILogger,
    ) {}

    // ── ISmartContextGenerationService ───────────────────────────────────────

    generate(request: SmartContextRequest): SmartContextResult {
        const startMs = Date.now();
        this._logger.info(
            `[SmartContextGenerationService] Starting — ` +
            `${request.contextPackage.sections.flatMap(s => s.files).length} file(s), ` +
            `${this._generators.length} generator(s)`
        );

        // Collect all files from context package (preserving section order)
        const allContextFiles = request.contextPackage.sections.flatMap(s => s.files);

        // Determine topN
        const topN = request.topN ?? allContextFiles.length;
        const toProcess = allContextFiles.slice(0, topN);

        // Build scoring result lookup map
        const scoreMap = new Map<string, ScoringResult>(
            request.rankedCandidates.map(r => [r.candidate.file.relativePath, r])
        );

        const generatorCtx: SmartContextGeneratorContext = {
            prompt:         request.prompt,
            intentAnalysis: request.intentAnalysis,
            contextPackage: request.contextPackage,
            allRankedFiles: request.rankedCandidates,
        };

        const assembledAt    = request.contextPackage.assembledAt;
        const intentVersion  = request.intentAnalysis?.analysedAt ?? null;
        const perGeneratorMs: Record<string, number> = {};
        let cacheHits = 0;
        const smartFiles: SmartContextFile[] = [];

        for (const ctxFile of toProcess) {
            const cacheKey = this._cache.buildKey(
                request.prompt,
                ctxFile.relativePath,
                assembledAt,
                intentVersion,
            );

            const cached = this._cache.get(cacheKey);
            if (cached) {
                cacheHits++;
                smartFiles.push(cached);
                continue;
            }

            const scoringResult = scoreMap.get(ctxFile.relativePath) ?? null;
            const smartFile     = this.processFile(ctxFile, scoringResult, generatorCtx, perGeneratorMs);
            this._cache.set(cacheKey, smartFile);
            smartFiles.push(smartFile);
        }

        // Post-process: remove exact duplicate sections across files
        const optimizedFiles = this.deduplicateCross(smartFiles);

        const totalMs       = Date.now() - startMs;
        const summary       = this.buildSummary(optimizedFiles, totalMs);
        const statistics    = this.buildStatistics(optimizedFiles, totalMs, cacheHits, perGeneratorMs);
        const qualityScore  = this.buildQualityScore(optimizedFiles, request, summary);

        this._logger.info(
            `[SmartContextGenerationService] Done — ${optimizedFiles.length} files, ` +
            `${summary.totalSectionsGenerated} sections, ` +
            `${summary.tokenReductionPct.toFixed(1)}% token reduction, ` +
            `${cacheHits} cache hit(s), ${totalMs}ms`
        );

        return {
            request,
            files:       optimizedFiles,
            summary,
            statistics,
            qualityScore,
            generatedAt: new Date().toISOString(),
        };
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private processFile(
        ctxFile:        ContextFile,
        scoringResult:  ScoringResult | null,
        generatorCtx:   SmartContextGeneratorContext,
        perGeneratorMs: Record<string, number>,
    ): SmartContextFile {
        const allSections: SmartContextSection[] = [];

        for (const generator of this._generators) {
            const t0 = Date.now();
            try {
                const section = generator.generate(ctxFile, scoringResult, generatorCtx);
                if (section) { allSections.push(section); }
            } catch (err) {
                this._logger.warn(
                    `[SmartContextGenerationService] Generator ${generator.generatorId} ` +
                    `failed for ${ctxFile.fileName}: ` +
                    `${err instanceof Error ? err.message : String(err)}`
                );
            }
            perGeneratorMs[generator.generatorId] =
                (perGeneratorMs[generator.generatorId] ?? 0) + (Date.now() - t0);
        }

        // Sort by priority, deduplicate by generatorId (keep first occurrence)
        const seenIds  = new Set<string>();
        const sections = allSections
            .sort((a, b) => a.priority - b.priority)
            .filter(s => {
                if (seenIds.has(s.generatorId)) { return false; }
                seenIds.add(s.generatorId);
                return true;
            });

        const estimatedTokens = sections.reduce((n, s) => n + s.tokens, 0);
        const originalTokens  = ctxFile.originalEstimatedTokens;
        const reductionPct    = originalTokens > 0
            ? Math.max(0, Math.min(100, (1 - estimatedTokens / originalTokens) * 100))
            : 0;

        return {
            relativePath:    ctxFile.relativePath,
            fileName:        ctxFile.fileName,
            language:        ctxFile.language,
            sectionType:     ctxFile.inclusionReason,
            relevanceScore:  ctxFile.relevanceScore,
            sections,
            estimatedTokens,
            originalTokens,
            reductionPct,
        };
    }

    /**
     * Removes exact-duplicate section content across files.
     * (Prevents the same dependency or namespace block appearing in multiple files.)
     */
    private deduplicateCross(files: SmartContextFile[]): SmartContextFile[] {
        const seenContents = new Set<string>();
        return files.map(f => {
            const dedupedSections = f.sections.filter(s => {
                const key = `${s.generatorId}|${s.content}`;
                if (seenContents.has(key)) { return false; }
                seenContents.add(key);
                return true;
            });
            if (dedupedSections.length === f.sections.length) { return f; }
            const newTokens = dedupedSections.reduce((n, s) => n + s.tokens, 0);
            const newRed    = f.originalTokens > 0
                ? Math.max(0, Math.min(100, (1 - newTokens / f.originalTokens) * 100))
                : 0;
            return { ...f, sections: dedupedSections, estimatedTokens: newTokens, reductionPct: newRed };
        });
    }

    private buildSummary(files: SmartContextFile[], generationMs: number): SmartContextSummary {
        const methodSection  = 'MethodGenerator';
        const depSection     = 'DependencyGenerator';
        const configSection  = 'ConfigurationGenerator';

        let totalSections = 0;
        let totalMethods  = 0;
        let totalDeps     = 0;
        let totalConfig   = 0;
        let tokensBefore  = 0;
        let tokensAfter   = 0;

        for (const f of files) {
            totalSections += f.sections.length;
            tokensBefore  += f.originalTokens;
            tokensAfter   += f.estimatedTokens;
            for (const s of f.sections) {
                if (s.generatorId === methodSection)  { totalMethods += s.itemCount; }
                if (s.generatorId === depSection)     { totalDeps    += s.itemCount; }
                if (s.generatorId === configSection)  { totalConfig  += s.itemCount; }
            }
        }

        const reductionPct = tokensBefore > 0
            ? Math.max(0, Math.min(100, (1 - tokensAfter / tokensBefore) * 100))
            : 0;

        const topFiles = [...files]
            .sort((a, b) => b.relevanceScore - a.relevanceScore)
            .slice(0, 5)
            .map(f => f.relativePath);

        return {
            totalFilesProcessed:       files.length,
            totalSectionsGenerated:    totalSections,
            totalMethodsIncluded:      totalMethods,
            totalDependenciesIncluded: totalDeps,
            totalConfigItemsIncluded:  totalConfig,
            estimatedTokensBefore:     tokensBefore,
            estimatedTokensAfter:      tokensAfter,
            tokenReductionPct:         Math.round(reductionPct * 10) / 10,
            topFiles,
            generationMs,
        };
    }

    private buildStatistics(
        files:          SmartContextFile[],
        totalMs:        number,
        cacheHits:      number,
        perGeneratorMs: Record<string, number>,
    ): SmartContextStatistics {
        const tokensBefore = files.reduce((n, f) => n + f.originalTokens, 0);
        const tokensAfter  = files.reduce((n, f) => n + f.estimatedTokens, 0);
        const reductionPct = tokensBefore > 0
            ? Math.max(0, Math.min(100, (1 - tokensAfter / tokensBefore) * 100))
            : 0;

        return {
            generationMs:          totalMs,
            generatorsExecuted:    this._generators.length,
            filesProcessed:        files.length,
            sectionsGenerated:     files.reduce((n, f) => n + f.sections.length, 0),
            cacheHit:              cacheHits > 0 && cacheHits === files.length,
            estimatedTokensBefore: tokensBefore,
            estimatedTokensAfter:  tokensAfter,
            tokenReductionPct:     Math.round(reductionPct * 10) / 10,
            perGeneratorMs:        Object.freeze({ ...perGeneratorMs }),
        };
    }

    private buildQualityScore(
        files:   SmartContextFile[],
        request: SmartContextRequest,
        summary: SmartContextSummary,
    ): SmartContextQualityScore {
        const ia = request.intentAnalysis;

        // ── Intent Coverage ───────────────────────────────────────────────────
        let intentCoverage = 50;  // baseline when no intent analysis
        if (ia && ia.keywords.length > 0) {
            const kwSet = new Set(ia.keywords.map(k => k.canonical.toLowerCase()));
            let matched = 0;
            for (const kw of kwSet) {
                const found = files.some(f =>
                    f.relativePath.toLowerCase().includes(kw) ||
                    f.sections.some(s => s.content.toLowerCase().includes(kw))
                );
                if (found) { matched++; }
            }
            intentCoverage = Math.round((matched / kwSet.size) * 100);
        }

        // ── Technology Coverage ───────────────────────────────────────────────
        let technologyCoverage = 50;
        if (ia && ia.technologies.length > 0) {
            let matched = 0;
            for (const tech of ia.technologies) {
                const techLower = tech.toLowerCase();
                if (files.some(f => f.relativePath.toLowerCase().includes(techLower) ||
                    f.sections.some(s => s.content.toLowerCase().includes(techLower)))) {
                    matched++;
                }
            }
            technologyCoverage = Math.round((matched / ia.technologies.length) * 100);
        }

        // ── Method Coverage ───────────────────────────────────────────────────
        const filesWithMethods = files.filter(f =>
            f.sections.some(s => s.generatorId === 'MethodGenerator')
        ).length;
        const methodCoverage = files.length > 0
            ? Math.round((filesWithMethods / files.length) * 100)
            : 0;

        // ── Dependency Coverage ───────────────────────────────────────────────
        const filesWithDeps = files.filter(f =>
            f.sections.some(s => s.generatorId === 'DependencyGenerator')
        ).length;
        const dependencyCoverage = files.length > 0
            ? Math.round((filesWithDeps / files.length) * 100)
            : 0;

        // ── Configuration Coverage ────────────────────────────────────────────
        const configFiles = files.filter(f => f.sectionType === 'configuration');
        const configWithSection = configFiles.filter(f =>
            f.sections.some(s => s.generatorId === 'ConfigurationGenerator')
        ).length;
        const configurationCoverage = configFiles.length > 0
            ? Math.round((configWithSection / configFiles.length) * 100)
            : 100;   // no config files = full coverage by definition

        // ── Duplicate Reduction ───────────────────────────────────────────────
        // Always 100 because we deduplicate aggressively
        const duplicateReduction = 100;

        // ── Token Reduction ───────────────────────────────────────────────────
        const tokenReduction = Math.round(summary.tokenReductionPct);

        // ── Overall ───────────────────────────────────────────────────────────
        const overall = Math.round(
            intentCoverage      * 0.25 +
            technologyCoverage  * 0.20 +
            methodCoverage      * 0.15 +
            dependencyCoverage  * 0.15 +
            configurationCoverage * 0.10 +
            duplicateReduction  * 0.05 +
            tokenReduction      * 0.10
        );

        // ── Recommendations ───────────────────────────────────────────────────
        const recommendations: string[] = [];
        if (intentCoverage < 50)       { recommendations.push('Include more files matching the primary intent.'); }
        if (technologyCoverage < 60)   { recommendations.push('Add more technology-specific files to improve coverage.'); }
        if (methodCoverage < 30)       { recommendations.push('Method coverage is low — consider expanding candidate selection.'); }
        if (dependencyCoverage < 30)   { recommendations.push('Build the dependency graph for richer dependency sections.'); }
        if (configurationCoverage < 50){ recommendations.push('Configuration coverage is low — ensure config files are indexed.'); }
        if (tokenReduction < 10)       { recommendations.push('Token reduction is minimal — files may already be optimised.'); }
        if (summary.totalFilesProcessed < 3) { recommendations.push('Context has few files — run Index Workspace for better results.'); }

        // ── Per-section scores ────────────────────────────────────────────────
        const perSectionScores: Record<string, number> = {
            Intent:        intentCoverage,
            Technology:    technologyCoverage,
            Methods:       methodCoverage,
            Dependencies:  dependencyCoverage,
            Configuration: configurationCoverage,
        };

        return {
            overall,
            intentCoverage,
            technologyCoverage,
            methodCoverage,
            dependencyCoverage,
            configurationCoverage,
            duplicateReduction,
            tokenReduction,
            recommendations: recommendations.slice(0, 5),
            perSectionScores: Object.freeze(perSectionScores),
        };
    }
}
