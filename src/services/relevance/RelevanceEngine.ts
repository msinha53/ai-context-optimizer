import { IRelevanceEngine, RelevanceContextBuildHints } from '../../interfaces/relevance/IRelevanceEngine';
import { IRelevanceScorer }        from '../../interfaces/relevance/IRelevanceScorer';
import { IDependencyGraphService } from '../../interfaces/dependency/IDependencyGraphService';
import { IWorkspaceQueryService }  from '../../interfaces/query/IWorkspaceQueryService';
import { IRelevanceScorerService } from '../../models/IRelevanceScorerService';
import { ILogger }                 from '../../models/ILogger';
import { IntentType }              from '../../models/intent/IntentType';
import { ScoringCategory }         from '../../models/relevance/ScoringCategory';
import { RelevanceContext }        from '../../models/relevance/RelevanceContext';
import { RelevanceCandidate }      from '../../models/relevance/RelevanceCandidate';
import { RelevanceScore }          from '../../models/relevance/RelevanceScore';
import { RelevanceWeights }        from '../../models/relevance/RelevanceWeights';
import { ScoringResult }           from '../../models/relevance/ScoringResult';
import { DependencyNodeSummary }   from '../../models/dependency/query/DependencyNodeSummary';
import { IDomainAnalysisService }  from '../../interfaces/domain/IDomainAnalysisService';
import { IDomainRuleProvider }     from '../../interfaces/domain/IDomainRuleProvider';
import { RelevanceWeightsConfig }  from './RelevanceWeightsConfig';
import { RelevanceScoreCache }     from './RelevanceScoreCache';

const CATEGORY_LABELS: Readonly<Record<ScoringCategory, string>> = {
    [ScoringCategory.Intent]: 'Intent',
    [ScoringCategory.Domain]: 'Domain',
    [ScoringCategory.Technology]: 'Technology',
    [ScoringCategory.Folder]: 'Folder',
    [ScoringCategory.Keyword]: 'Keyword',
    [ScoringCategory.Dependency]: 'Dependency',
    [ScoringCategory.Symbol]: 'Symbol',
    [ScoringCategory.FileName]: 'FileName',
    [ScoringCategory.Configuration]: 'Configuration',
    [ScoringCategory.Recency]: 'Recency',
    [ScoringCategory.Custom]: 'Custom',
};

/**
 * Orchestrates all registered IRelevanceScorer instances to produce a ranked,
 * weighted, and normalised list of relevance results.
 *
 * Architecture — Open/Closed Principle:
 *   A new scorer is added by registering it at construction.
 *   This class never changes for new scoring behaviours.
 *
 * Scoring algorithm (per candidate):
 *   1. Run every scorer independently → rawScore 0–100.
 *   2. Group by ScoringCategory; average the rawScores within each group.
 *   3. Compute effectiveTotalWeight = sum of weights for categories that have scorers.
 *   4. finalScore = Σ (avgRawScore[cat] × weight[cat]) / effectiveTotalWeight.
 *   5. Confidence = f(finalScore, fraction of non-zero scorers, depStrength).
 *   6. Sort results descending by (finalScore, confidence).
 */
export class RelevanceEngine implements IRelevanceEngine {

    constructor(
        private readonly scorers:          IRelevanceScorer[],
        private readonly weights:          RelevanceWeights,
        private readonly cache:            RelevanceScoreCache | null,
        private readonly queryService:     IWorkspaceQueryService,
        private readonly graphService:     IDependencyGraphService,
        private readonly keywordExtractor: IRelevanceScorerService,
        private readonly domainAnalyzer:   IDomainAnalysisService,
        private readonly domainRuleProvider: IDomainRuleProvider,
        private readonly logger:           ILogger,
    ) {}

    // ─────────────────────────────────────────────────────────────────────────
    // IRelevanceEngine — public API
    // ─────────────────────────────────────────────────────────────────────────

    buildContext(query: string, hints?: RelevanceContextBuildHints): RelevanceContext {
        // Keywords — reuse existing extraction logic (stop words, camelCase split)
        const keywords = this.keywordExtractor.extractKeywords(query);

        // Versions for cache keying
        const indexVersion = this.queryService.getWorkspaceSummary().indexedAt;
        const graph        = this.graphService.getGraph();
        const graphVersion = graph?.builtAt ?? null;

        // ── fileNodeMap: relativePath → all DependencyNodeSummary in that file ──
        const fileNodeMap = new Map<string, DependencyNodeSummary[]>();
        if (graph) {
            for (const node of graph.getNodes()) {
                const key = node.relativePath;
                if (!key) { continue; }
                if (!fileNodeMap.has(key)) { fileNodeMap.set(key, []); }
                const incoming = graph.getEdgesTo(node.id).length;
                const outgoing = graph.getEdgesFrom(node.id).length;
                fileNodeMap.get(key)!.push({
                    id:            node.id,
                    label:         node.label,
                    type:          node.type,
                    relativePath:  node.relativePath,
                    line:          node.line,
                    incomingEdges: incoming,
                    outgoingEdges: outgoing,
                    totalEdges:    incoming + outgoing,
                });
            }
        }

        // Pre-compute max aggregate edge count for DependencyScorer normalisation
        let maxFileNodeEdges = 1;
        for (const nodes of fileNodeMap.values()) {
            const total = nodes.reduce((s, n) => s + n.totalEdges, 0);
            if (total > maxFileNodeEdges) { maxFileNodeEdges = total; }
        }

        // ── fileSymbolMap: relativePath → WorkspaceSymbolSummary[] ───────────
        const fileSymbolMap = new Map<string, typeof allSymbols[0][]>();
        const allSymbols    = this.queryService.getAllSymbols();
        for (const sym of allSymbols) {
            const key = sym.relativePath;
            if (!fileSymbolMap.has(key)) { fileSymbolMap.set(key, []); }
            fileSymbolMap.get(key)!.push(sym);
        }

        const summary = this.queryService.getWorkspaceSummary();

        const detectedTechnologies = (hints?.intentAnalysis?.technologies ?? []).map(t => String(t));
        const domainRules = this.domainRuleProvider.getConfiguration();
        const domainAnalysis = hints?.domainAnalysis ?? this.domainAnalyzer.analyze(
            query,
            keywords,
            detectedTechnologies,
        );

        const isConfigurationRequest = this.isConfigurationRequest(
            query,
            keywords,
            hints,
            domainRules.configurationRules.explicitConfigKeywords,
        );

        const fileDependencyMap = new Map<string, Set<string>>();
        const reverseFileDependencyMap = new Map<string, Set<string>>();
        if (graph) {
            for (const edge of graph.getEdges()) {
                const fromNode = graph.getNode(edge.fromId);
                const toNode = graph.getNode(edge.toId);
                const fromPath = fromNode?.relativePath;
                const toPath = toNode?.relativePath;

                if (!fromPath || !toPath || fromPath === toPath) { continue; }

                if (!fileDependencyMap.has(fromPath)) { fileDependencyMap.set(fromPath, new Set<string>()); }
                fileDependencyMap.get(fromPath)!.add(toPath);

                if (!reverseFileDependencyMap.has(toPath)) { reverseFileDependencyMap.set(toPath, new Set<string>()); }
                reverseFileDependencyMap.get(toPath)!.add(fromPath);
            }
        }

        return {
            query,
            keywords,
            indexVersion,
            graphVersion,
            contextCreatedAt:  new Date().toISOString(),
            fileNodeMap,
            fileSymbolMap,
            maxFileNodeEdges,
            totalIndexedFiles: summary.totalFiles,
            intent: hints?.intentAnalysis?.primaryIntent ?? IntentType.Unknown,
            intentConfidence: hints?.intentAnalysis?.confidence ?? 0,
            detectedTechnologies,
            domainAnalysis,
            domainRules,
            isConfigurationRequest,
            fileDependencyMap,
            reverseFileDependencyMap,
        };
    }

    score(context: RelevanceContext, candidates: RelevanceCandidate[]): ScoringResult[] {
        const results = candidates.map(c => this.scoreOne(context, c));
        const sorted = results.sort((a, b) =>
            b.finalScore !== a.finalScore
                ? b.finalScore - a.finalScore
                : b.confidence - a.confidence,
        );

        return this.applyDependencyBoost(context, sorted);
    }

    scoreOne(context: RelevanceContext, candidate: RelevanceCandidate): ScoringResult {
        const relativePath = candidate.file.relativePath;

        // Check cache
        if (this.cache) {
            const cached = this.cache.get(
                context.indexVersion, context.graphVersion, context.query, relativePath,
            );
            if (cached) { return cached; }
        }

        const result = this.computeResult(context, candidate);

        // Store in cache
        if (this.cache) {
            this.cache.set(
                context.indexVersion, context.graphVersion, context.query, relativePath, result,
            );
        }

        return result;
    }

    getWeights(): RelevanceWeights {
        return this.weights;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Core scoring logic
    // ─────────────────────────────────────────────────────────────────────────

    private computeResult(context: RelevanceContext, candidate: RelevanceCandidate): ScoringResult {
        // ── Step 1: run every scorer ─────────────────────────────────────────
        const rawEntries: Array<{ scorer: IRelevanceScorer; rawScore: number; reason: string | null }> = [];
        for (const scorer of this.scorers) {
            let rawScore = 0;
            let reason: string | null = null;
            try {
                rawScore = Math.min(100, Math.max(0, scorer.calculateScore(context, candidate)));
                if (rawScore > 0 && scorer.describeContribution) {
                    reason = scorer.describeContribution(context, candidate);
                }
            } catch (err) {
                this.logger.error(
                    `[RelevanceEngine] Scorer "${scorer.getName()}" threw an exception`,
                    err instanceof Error ? err : undefined,
                );
            }
            rawEntries.push({ scorer, rawScore, reason });
        }

        // ── Step 2: group by category, compute averages ───────────────────────
        const categoryGroups = new Map<ScoringCategory, number[]>();
        for (const { scorer, rawScore } of rawEntries) {
            const cat = scorer.getCategory();
            if (!categoryGroups.has(cat)) { categoryGroups.set(cat, []); }
            categoryGroups.get(cat)!.push(rawScore);
        }

        const activeCategories = Array.from(categoryGroups.keys());
        const effectiveTotalWeight = RelevanceWeightsConfig.partialWeight(this.weights, activeCategories);

        // ── Step 3: compute final score from category averages ────────────────
        let finalScore = 0;
        const categoryAvgMap = new Map<ScoringCategory, number>();
        for (const [cat, group] of categoryGroups.entries()) {
            const avg    = group.reduce((s, v) => s + v, 0) / group.length;
            const weight = RelevanceWeightsConfig.getWeight(this.weights, cat);
            categoryAvgMap.set(cat, avg);
            if (effectiveTotalWeight > 0) {
                finalScore += avg * (weight / effectiveTotalWeight);
            }
        }
        finalScore = Math.min(100, Math.round(finalScore));

        // ── Step 4: build per-scorer RelevanceScore[] ────────────────────────
        const scores: RelevanceScore[] = rawEntries.map(({ scorer, rawScore }) => {
            const cat       = scorer.getCategory();
            const groupSize = categoryGroups.get(cat)?.length ?? 1;
            const weight    = RelevanceWeightsConfig.getWeight(this.weights, cat);
            // Each scorer's contribution = its proportional share of the category weight
            const contribution = effectiveTotalWeight > 0
                ? Math.round((rawScore * weight) / (effectiveTotalWeight * groupSize) * 10) / 10
                : 0;
            return { scorerName: scorer.getName(), category: cat, rawScore, weight, contribution };
        });

        // ── Step 5: confidence ────────────────────────────────────────────────
        const confidence = this.computeConfidence(scores, finalScore);

        const scorerReasons = rawEntries
            .filter(e => e.rawScore > 0 && !!e.reason)
            .sort((a, b) => b.rawScore - a.rawScore)
            .slice(0, 6)
            .map(e => e.reason as string);

        // ── Step 6: explanation ───────────────────────────────────────────────
        const explanation = this.buildExplanation(
            categoryGroups, categoryAvgMap, effectiveTotalWeight, finalScore, confidence, scorerReasons,
        );

        return { candidate, finalScore, scores, confidence, explanation };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Confidence calculation
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Derives a 0–100 confidence value from three signals:
     *   60% — magnitude of the final score
     *   30% — fraction of scorers that produced a non-zero result (breadth)
     *   10% — raw dependency strength (if a DependencyScorer contributed)
     *
     * The architecture intentionally isolates this method so it can be replaced
     * or extended without touching the rest of the engine.
     */
    private computeConfidence(scores: RelevanceScore[], finalScore: number): number {
        if (scores.length === 0) { return 0; }

        const nonZeroCount = scores.filter(s => s.rawScore > 0).length;
        const breadthRatio = nonZeroCount / scores.length;

        const depEntry  = scores.find(s => s.category === ScoringCategory.Dependency || s.scorerName.includes('Dependency'));
        const depStrength = depEntry ? depEntry.rawScore / 100 : 0;

        const confidence = (finalScore / 100) * 60 + breadthRatio * 30 + depStrength * 10;
        return Math.min(100, Math.round(confidence));
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Explanation builder
    // ─────────────────────────────────────────────────────────────────────────

    private buildExplanation(
        categoryGroups:    Map<ScoringCategory, number[]>,
        categoryAvgMap:    Map<ScoringCategory, number>,
        effectiveTotalWeight: number,
        finalScore:        number,
        confidence:        number,
        scorerReasons:     string[],
    ): string {
        const LABEL_COL = 24;
        const lines: string[] = [];

        const pad = (label: string): string => {
            const dotsNeeded = Math.max(2, LABEL_COL - label.length);
            return `${label} ${'.'  .repeat(dotsNeeded)} `;
        };

        for (const [cat] of categoryGroups.entries()) {
            const avg    = categoryAvgMap.get(cat) ?? 0;
            const weight = RelevanceWeightsConfig.getWeight(this.weights, cat);
            const contrib = effectiveTotalWeight > 0
                ? Math.round(avg * (weight / effectiveTotalWeight))
                : 0;
            const label = CATEGORY_LABELS[cat] ?? cat;
            lines.push(`${pad(`${label} Match`)}${String(contrib).padStart(3)}`);
        }

        lines.push('\u2500'.repeat(LABEL_COL + 7));
        lines.push(`${pad('Final Score')}${String(finalScore).padStart(3)}`);
        lines.push(`${pad('Confidence')}${String(confidence).padStart(3)}%`);

        if (scorerReasons.length > 0) {
            lines.push('');
            lines.push('Reasons:');
            for (const reason of scorerReasons) {
                lines.push(`- ${reason}`);
            }
        }

        return lines.join('\n');
    }

    private isConfigurationRequest(
        query: string,
        keywords: string[],
        hints: RelevanceContextBuildHints | undefined,
        configKeywords: string[],
    ): boolean {
        if (hints?.intentAnalysis?.primaryIntent === IntentType.Configuration) {
            return true;
        }

        const queryLower = query.toLowerCase();
        const keywordSet = new Set(keywords.map(k => k.toLowerCase()));
        for (const c of configKeywords) {
            if (keywordSet.has(c) || queryLower.includes(c)) {
                return true;
            }
        }

        return false;
    }

    private applyDependencyBoost(context: RelevanceContext, ranked: ScoringResult[]): ScoringResult[] {
        const boostCfg = context.domainRules.dependencyBoost;
        if (!boostCfg.enabled || ranked.length === 0) { return ranked; }

        const seeds = ranked
            .filter(r => r.finalScore >= boostCfg.minSeedScore)
            .slice(0, boostCfg.topSeedCount);
        if (seeds.length === 0) { return ranked; }

        const seedPaths = new Set(seeds.map(s => s.candidate.file.relativePath));

        const boosted = ranked.map(result => {
            const path = result.candidate.file.relativePath;
            if (seedPaths.has(path)) { return result; }

            const outgoing = context.fileDependencyMap.get(path) ?? new Set<string>();
            const incoming = context.reverseFileDependencyMap.get(path) ?? new Set<string>();

            let linkedSeeds = 0;
            for (const seedPath of seedPaths) {
                if (outgoing.has(seedPath) || incoming.has(seedPath)) {
                    linkedSeeds++;
                }
            }

            if (linkedSeeds === 0) { return result; }

            const boost = Math.min(boostCfg.maxBoost, linkedSeeds * boostCfg.boostPerLinkedSeed);
            const boostedScore = Math.min(100, Math.round(result.finalScore + boost));
            const extraReason = `- Dependency boost via ${linkedSeeds} linked top file(s) (+${boost})`;

            return {
                ...result,
                finalScore: boostedScore,
                explanation: `${result.explanation}\n${extraReason}`,
            };
        });

        return boosted.sort((a, b) =>
            b.finalScore !== a.finalScore
                ? b.finalScore - a.finalScore
                : b.confidence - a.confidence,
        );
    }
}
