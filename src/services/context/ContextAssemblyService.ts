import { IDependencyQueryService } from '../../interfaces/dependency/query/IDependencyQueryService';
import { IWorkspaceQueryService }  from '../../interfaces/query/IWorkspaceQueryService';
import { IContextAssemblyService } from '../../interfaces/context/IContextAssemblyService';
import { IContextExporter }        from '../../interfaces/context/IContextExporter';
import { ILogger }                 from '../../models/ILogger';

import { ContextRequest }            from '../../models/context/ContextRequest';
import { ContextPackage }            from '../../models/context/ContextPackage';
import { ContextBudget, TokenBudget } from '../../models/context/ContextBudget';
import { ContextAssemblyOptions, defaultContextAssemblyOptions } from '../../models/context/ContextAssemblyOptions';
import { ContextFile, ContextSectionType, ContextFileSummary } from '../../models/context/ContextFile';
import { ContextSection, SECTION_ORDER, SECTION_TITLES }       from '../../models/context/ContextSection';
import { ContextSummary }            from '../../models/context/ContextSummary';
import { ContextAssemblyStatistics } from '../../models/context/ContextAssemblyStatistics';

import { ContextAssemblyCache }      from './ContextAssemblyCache';
import { ContextBudgetCalculator }   from './ContextBudgetCalculator';
import { ContextFileSummarizer }     from './ContextFileSummarizer';

import { WorkspaceFileSummary }      from '../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary }    from '../../models/query/WorkspaceSymbolSummary';
import { ScoringResult }             from '../../models/relevance/ScoringResult';

/** Token estimate for a file summary object (replaces oversized file content). */
const SUMMARY_TOKEN_ESTIMATE = 150;

/**
 * Minimum final relevance score required for a file to be included in the
 * assembled context package. Prevents low-signal prompts from pulling in
 * unrelated workspace internals just to fill budget.
 */
const MIN_CONTEXT_RELEVANCE_SCORE = 15;

/** Path fragments that indicate a file is auto-generated. */
const GENERATED_PATTERNS = [
    '/obj/', '/bin/', '/.next/', '/dist/', '/out/', '/_generated/',
    '/generated/', '/auto-generated/', 'g.cs', '.g.ts',
];

/** Path fragments that indicate a file is a test file. */
const TEST_PATTERNS = [
    '.spec.', '.test.', '/__tests__/', '/test/', '/tests/', '/spec/',
];

type ExcludedFile = { relativePath: string; reason: string };

/**
 * Transforms a ranked list of file candidates into an optimised, budgeted
 * AI context package.
 *
 * Design constraints:
 * - MUST NOT access the filesystem.
 * - MUST NOT call ITokenCounterService (async, requires file content).
 * - Uses WorkspaceFileSummary.estimatedTokenCount for all token budgeting.
 * - All work is synchronous.
 */
export class ContextAssemblyService implements IContextAssemblyService {

    private readonly _summarizer: ContextFileSummarizer;

    constructor(
        private readonly _depQueryService: IDependencyQueryService,
        private readonly _queryService:    IWorkspaceQueryService,
        private readonly _exporters:       IContextExporter[],
        private readonly _cache:           ContextAssemblyCache | null,
        private readonly _logger:          ILogger,
    ) {
        this._summarizer = new ContextFileSummarizer();
    }

    // ── IContextAssemblyService ───────────────────────────────────────────────

    assemble(request: ContextRequest): ContextPackage {
        const cacheKey = this._cache?.makeKey(request);
        if (cacheKey && this._cache?.has(cacheKey)) {
            return this._cache.get(cacheKey)!;
        }

        const startTime = Date.now();
        this._logger.info('[ContextAssemblyService] Assembling context package…');

        // 1. Resolve the effective budget (prompt tokens deducted)
        const promptTokens  = ContextBudgetCalculator.estimateTokens(request.prompt);
        const actualBudget: ContextBudget = {
            maxTokens:         request.budget.maxTokens,
            reservedForPrompt: promptTokens,
            availableTokens:   Math.max(0, request.budget.maxTokens - promptTokens),
        };

        // 2. Build symbol lookup: relativePath → symbols[]
        const symbolMap = this._buildSymbolMap();

        // 3. Build file-node lookup: relativePath → nodeId (for dep expansion)
        const fileNodeIdMap = this._buildFileNodeIdMap();

        // 4. Determine primary candidates (top ~20% or 5, whichever is smaller)
        const candidates   = request.rankedCandidates.slice(0, request.options.maxCandidatesToEvaluate);
        const primaryCount = Math.max(1, Math.min(5, Math.ceil(candidates.length * 0.2)));
        const primaryPaths = new Set(
            candidates.slice(0, primaryCount).map(r => r.candidate.file.relativePath)
        );

        // 5. Expand direct dependencies of primary files
        const depPaths = this._expandDependencies(primaryPaths, fileNodeIdMap);

        // 6. Assemble sections with token budgeting
        const { sections, summary, stats } = this._buildSections(
            request.options,
            candidates,
            primaryPaths,
            depPaths,
            actualBudget,
            symbolMap,
            fileNodeIdMap,
            request.budget.maxTokens,
        );

        const pkg: ContextPackage = {
            prompt:       request.prompt,
            sections,
            budget:       actualBudget,
            summary,
            statistics:   stats,
            assembledAt:  new Date().toISOString(),
            elapsedMs:    Date.now() - startTime,
            indexVersion: request.indexVersion,
            graphVersion: request.graphVersion,
        };

        this._logger.info(
            `[ContextAssemblyService] Done — ${summary.totalFilesIncluded} files, ` +
            `${summary.estimatedTotalTokens} tokens, ${pkg.elapsedMs}ms`,
        );

        if (cacheKey && this._cache) {
            this._cache.set(cacheKey, pkg);
        }

        return pkg;
    }

    getDefaultOptions(): ContextAssemblyOptions {
        return defaultContextAssemblyOptions();
    }

    createBudget(maxTokens: number, reservedForPrompt: number = 0): ContextBudget {
        return ContextBudgetCalculator.from(maxTokens, reservedForPrompt);
    }

    createPresetBudget(preset: TokenBudget): ContextBudget {
        return ContextBudgetCalculator.fromPreset(preset);
    }

    exportAs(pkg: ContextPackage, format: string): string {
        const exporter = this._exporters.find(e => e.format === format);
        if (!exporter) {
            this._logger.warn(`[ContextAssemblyService] No exporter registered for format "${format}"`);
            return '';
        }
        return exporter.export(pkg);
    }

    // ── Private: build helpers ────────────────────────────────────────────────

    private _buildSymbolMap(): Map<string, WorkspaceSymbolSummary[]> {
        const map = new Map<string, WorkspaceSymbolSummary[]>();
        for (const sym of this._queryService.getAllSymbols()) {
            let arr = map.get(sym.relativePath);
            if (!arr) { arr = []; map.set(sym.relativePath, arr); }
            arr.push(sym);
        }
        return map;
    }

    private _buildFileNodeIdMap(): Map<string, string> {
        const map = new Map<string, string>();
        for (const node of this._depQueryService.findNodesByType('File')) {
            if (node.relativePath) {
                map.set(node.relativePath, node.id);
            }
        }
        return map;
    }

    private _expandDependencies(
        primaryPaths: Set<string>,
        fileNodeIdMap: Map<string, string>,
    ): Set<string> {
        const depPaths = new Set<string>();
        for (const path of primaryPaths) {
            const nodeId = fileNodeIdMap.get(path);
            if (!nodeId) { continue; }
            for (const dep of this._depQueryService.findDirectDependencies(nodeId)) {
                if (
                    dep.relativePath &&
                    !primaryPaths.has(dep.relativePath) &&
                    (dep.type === 'File' || dep.type === 'Configuration')
                ) {
                    depPaths.add(dep.relativePath);
                }
            }
        }
        return depPaths;
    }

    private _buildSections(
        options:       ContextAssemblyOptions,
        candidates:    ScoringResult[],
        primaryPaths:  Set<string>,
        depPaths:      Set<string>,
        budget:        ContextBudget,
        symbolMap:     Map<string, WorkspaceSymbolSummary[]>,
        fileNodeIdMap: Map<string, string>,
        originalBudgetMax: number,
    ): { sections: ContextSection[]; summary: ContextSummary; stats: ContextAssemblyStatistics } {

        const included:          ContextFile[]  = [];
        const excluded:          ExcludedFile[] = [];
        const seen               = new Set<string>();
        let   usedTokens         = 0;
        let   duplicatesSkipped  = 0;
        let   summarizedCount    = 0;
        let   budgetExhaustedAt: string | null = null;

        // Classify + sort candidates
        type Classified = { result: ScoringResult; sectionType: ContextSectionType };
        const classified: Classified[] = candidates.map(r => ({
            result:      r,
            sectionType: this._classifyFile(r.candidate.file, primaryPaths, depPaths),
        }));

        classified.sort((a, b) => {
            const oa = SECTION_ORDER.indexOf(a.sectionType);
            const ob = SECTION_ORDER.indexOf(b.sectionType);
            if (oa !== ob) { return oa - ob; }
            return b.result.finalScore - a.result.finalScore;
        });

        for (const { result, sectionType } of classified) {
            const file = result.candidate.file;
            const path = file.relativePath;

            if (result.finalScore < MIN_CONTEXT_RELEVANCE_SCORE) {
                excluded.push({
                    relativePath: path,
                    reason: `Below relevance threshold (${result.finalScore} < ${MIN_CONTEXT_RELEVANCE_SCORE})`,
                });
                continue;
            }

            if (seen.has(path)) {
                duplicatesSkipped++;
                continue;
            }

            // Filter: test files
            if (!options.includeTests && this._isTestFile(path)) {
                excluded.push({ relativePath: path, reason: 'Test files excluded by options' });
                continue;
            }

            // Filter: generated files
            if (!options.includeGeneratedCode && this._isGeneratedFile(path)) {
                excluded.push({ relativePath: path, reason: 'Generated code excluded by options' });
                continue;
            }

            // File count cap
            if (included.length >= options.maxFiles) {
                excluded.push({ relativePath: path, reason: 'File count limit reached' });
                continue;
            }

            // Token budgeting
            const rawTokens    = file.estimatedTokenCount;
            const isSummarized = options.preferSummaries && rawTokens > options.oversizedFileThreshold;
            const tokenCost    = isSummarized ? SUMMARY_TOKEN_ESTIMATE : rawTokens;

            if (usedTokens + tokenCost > budget.availableTokens) {
                if (!budgetExhaustedAt) { budgetExhaustedAt = path; }
                excluded.push({ relativePath: path, reason: 'Token budget exceeded' });
                continue;
            }

            // Include
            seen.add(path);
            usedTokens += tokenCost;
            if (isSummarized) { summarizedCount++; }

            const fileSymbols = symbolMap.get(path) ?? [];
            const topSymbols  = fileSymbols.slice(0, 20).map(s => s.name);
            const depCount    = fileNodeIdMap.has(path)
                ? this._depQueryService.findDirectDependencies(fileNodeIdMap.get(path)!).length
                : 0;

            const summary: ContextFileSummary | undefined = isSummarized
                ? this._summarizer.summarize(file, fileSymbols, depCount)
                : undefined;

            const contextFile: ContextFile = {
                relativePath:   path,
                fileName:       file.fileName,
                language:       file.language,
                estimatedTokens: tokenCost,
                originalEstimatedTokens: rawTokens,
                inclusionReason: sectionType,
                relevanceScore:  result.finalScore,
                confidence:      result.confidence,
                symbolCount:     file.symbolCount,
                lineCount:       file.lineCount,
                sectionIndex:    SECTION_ORDER.indexOf(sectionType),
                symbols:         topSymbols,
                dependsOn:       [],
                isSummarized,
                summary,
            };

            included.push(contextFile);
        }

        // Group by section type
        const sectionMap = new Map<ContextSectionType, ContextFile[]>();
        for (const f of included) {
            const type = f.inclusionReason;
            if (!sectionMap.has(type)) { sectionMap.set(type, []); }
            sectionMap.get(type)!.push(f);
        }

        const sections: ContextSection[] = [];
        for (const sType of SECTION_ORDER) {
            const files = sectionMap.get(sType) ?? [];
            if (files.length > 0) {
                sections.push({
                    type:        sType,
                    title:       SECTION_TITLES[sType],
                    files,
                    totalTokens: files.reduce((s, f) => s + f.estimatedTokens, 0),
                });
            }
        }

        const totalIncluded  = included.length;
        const totalEvaluated = candidates.length;
        const depIncluded    = included.filter(f => f.inclusionReason === 'direct-dependency').length;
        const depTotal       = depPaths.size;

        const contextSummary: ContextSummary = {
            totalFilesIncluded:   totalIncluded,
            totalFilesExcluded:   excluded.length,
            totalFilesEvaluated:  totalEvaluated,
            coveragePct:          totalEvaluated > 0
                ? Math.round((totalIncluded / totalEvaluated) * 100) : 0,
            estimatedTotalTokens: usedTokens,
            tokenBudgetUsedPct:   originalBudgetMax > 0
                ? Math.min(100, Math.round((usedTokens / originalBudgetMax) * 100)) : 0,
            dependencyCoverage:   depTotal > 0
                ? Math.round((depIncluded / depTotal) * 100) : 100,
            qualityScore: (() => {
                if (included.length === 0) { return 0; }
                const avgRelevance    = Math.round(
                    included.reduce((s, f) => s + f.relevanceScore, 0) / included.length
                );
                const depCovScore     = depTotal > 0 ? Math.round((depIncluded / depTotal) * 100) : 100;
                const tokenEfficiency = originalBudgetMax > 0
                    ? Math.min(100, Math.round((usedTokens / originalBudgetMax) * 110)) : 50;
                const sectionTypes    = new Set(included.map(f => f.inclusionReason)).size;
                const diversityScore  = Math.min(100, sectionTypes * 20);
                return Math.round(
                    avgRelevance    * 0.35 +
                    depCovScore     * 0.25 +
                    tokenEfficiency * 0.20 +
                    diversityScore  * 0.20
                );
            })(),
            excludedFiles: excluded,
        };

        const stats: ContextAssemblyStatistics = {
            primaryFilesCount:        included.filter(f => f.inclusionReason === 'primary').length,
            dependencyFilesCount:     included.filter(f => f.inclusionReason === 'direct-dependency').length,
            interfaceFilesCount:      included.filter(f => f.inclusionReason === 'interface').length,
            implementationFilesCount: included.filter(f => f.inclusionReason === 'implementation').length,
            configurationFilesCount:  included.filter(f => f.inclusionReason === 'configuration').length,
            modelFilesCount:          included.filter(f => f.inclusionReason === 'shared-model').length,
            supportingFilesCount:     included.filter(f => f.inclusionReason === 'supporting').length,
            summarizedFilesCount:     summarizedCount,
            duplicatesSkipped,
            budgetExhaustedAt,
        };

        return { sections, summary: contextSummary, stats };
    }

    // ── Private: classification helpers ──────────────────────────────────────

    private _classifyFile(
        file:         WorkspaceFileSummary,
        primaryPaths: Set<string>,
        depPaths:     Set<string>,
    ): ContextSectionType {
        if (primaryPaths.has(file.relativePath)) { return 'primary'; }
        if (depPaths.has(file.relativePath))      { return 'direct-dependency'; }

        const lower = file.relativePath.toLowerCase().replace(/\\/g, '/');
        const ext   = file.extension.toLowerCase();
        const stem  = file.fileName.toLowerCase().replace(/\.[^.]+$/, '');

        // Interface: path segment or I-prefix convention
        if (lower.includes('/interfaces/') || lower.includes('/interface/')) {
            return 'interface';
        }
        // I-prefix convention: IFoo.ts (first 2 chars: uppercase I then uppercase letter)
        if (/^I[A-Z]/.test(file.fileName)) {
            return 'interface';
        }

        // Configuration: .json/.yaml/.yml/.env or "config" in the name/path
        if (ext === '.json' || ext === '.yaml' || ext === '.yml' || ext === '.env') {
            return 'configuration';
        }
        if (lower.includes('config') || lower.includes('appsettings') || lower.includes('.env')) {
            return 'configuration';
        }

        // Shared models: models / dto / entities / types paths
        if (
            lower.includes('/models/') || lower.includes('/model/') ||
            lower.includes('/dto/') || lower.includes('/dtos/') ||
            lower.includes('/entities/') || lower.includes('/entity/') ||
            lower.includes('/types/') || lower.includes('/type/')
        ) {
            return 'shared-model';
        }

        // Implementation: typical suffix patterns
        if (
            stem.endsWith('service')    || stem.endsWith('handler')    ||
            stem.endsWith('repository') || stem.endsWith('controller') ||
            stem.endsWith('provider')   || stem.endsWith('middleware')  ||
            stem.endsWith('resolver')   || stem.endsWith('factory')
        ) {
            return 'implementation';
        }

        return 'supporting';
    }

    private _isTestFile(path: string): boolean {
        const lower = path.toLowerCase().replace(/\\/g, '/');
        return TEST_PATTERNS.some(p => lower.includes(p));
    }

    private _isGeneratedFile(path: string): boolean {
        const lower = path.toLowerCase().replace(/\\/g, '/');
        return GENERATED_PATTERNS.some(p => lower.includes(p));
    }
}
