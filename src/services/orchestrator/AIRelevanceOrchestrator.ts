import { IAIRelevanceOrchestrator }  from '../../interfaces/orchestrator/IAIRelevanceOrchestrator';
import { ICandidateAggregator }      from '../../interfaces/candidates/ICandidateAggregator';
import { IRelevanceEngine }          from '../../interfaces/relevance/IRelevanceEngine';
import { IContextAssemblyService }   from '../../interfaces/context/IContextAssemblyService';
import { IWorkspaceQueryService }    from '../../interfaces/query/IWorkspaceQueryService';
import { IIntentAnalysisService }    from '../../interfaces/intent/IIntentAnalysisService';
import { IExplainabilityService }    from '../../interfaces/explainability/IExplainabilityService';
import { ISmartContextGenerationService }  from '../../interfaces/smartcontext/ISmartContextGenerationService';
import { ISemanticCandidateDiscoveryService } from '../../interfaces/semantic/ISemanticCandidateDiscoveryService';
import { IPipelineValidationService }      from '../../interfaces/pipeline/IPipelineValidationService';
import { PipelineStage }                   from '../../models/pipeline/PipelineStage';
import { IRelevanceScorerService }   from '../../models/IRelevanceScorerService';
import { ILogger }                   from '../../models/ILogger';
import { EntityMatchService }        from '../relevance/EntityMatchService';
import { EntityAnalysisResult }      from '../../models/relevance/EntityMatchResult';
import { FALLBACK_SCORE_FACTOR }     from '../../utils/RankingConstants';
import { PipelineDiagnosticsReport } from '../../models/orchestrator/PipelineDiagnosticsReport';
import { ContextBudgetStrategy }     from '../context/ContextBudgetStrategy';
import { ContextBudgetStrategyResult } from '../../models/context/ContextBudgetStrategyResult';
import { DependencyAwareRanker }     from '../relevance/DependencyAwareRanker';
import { FileRole }                  from '../../models/relevance/FileRole';
import { DependencyChainResult }     from '../../models/context/DependencyChain';

import { AIRequest }                from '../../models/orchestrator/AIRequest';
import { AIResponse }               from '../../models/orchestrator/AIResponse';
import { AIExecutionStatistics }    from '../../models/orchestrator/AIExecutionStatistics';
import { CancellationToken }        from '../../models/orchestrator/CancellationToken';

import { ContextRequest }           from '../../models/context/ContextRequest';
import { RelevanceCandidate }       from '../../models/relevance/RelevanceCandidate';
import { defaultCandidateRequest }  from '../../models/candidates/CandidateRequest';
import { CandidateRequest }         from '../../models/candidates/CandidateRequest';
import { Candidate }                from '../../models/candidates/Candidate';
import { CandidateSource }          from '../../models/candidates/CandidateSource';
import { CandidateSourceType }      from '../../models/candidates/CandidateSourceType';
import { IntentAnalysis }           from '../../models/intent/IntentAnalysis';
import { SemanticDiscoveryResult }  from '../../models/semantic/SemanticDiscoveryResult';

/** Semantic version of the orchestration pipeline. Increment with each sprint. */
const PIPELINE_VERSION = '3.3.6';

/**
 * Coordinates the five-phase AI relevance pipeline.
 *
 * Phase 0 — Intent Analysis       : IIntentAnalysisService.analyze()
 * Phase 1 — Keyword Extraction    : IRelevanceScorerService.extractKeywords() + intent synonyms
 * Phase 2 — Candidate Generation  : ICandidateAggregator.aggregate()
 * Phase 2.5 — Semantic Discovery  : ISemanticCandidateDiscoveryService.discover()
 * Phase 3 — Relevance Ranking     : IRelevanceEngine.buildContext() + score()
 * Phase 4 — Context Assembly      : IContextAssemblyService.assemble()
 * Phase 5 — Explainability        : IExplainabilityService.explain()
 * Phase 6 — Smart Context Gen     : ISmartContextGenerationService.generate()
 * Phase 7 — Pipeline Validation   : IPipelineValidationService.validate() (read-only diagnostics)
 *
 * Design:
 * - Contains zero ranking or assembly logic (pure coordinator).
 * - Provider failures inside the aggregator do not propagate here.
 * - Returns a valid partial result even when the index is empty.
 * - All caching is handled by the injected services.
 */
export class AIRelevanceOrchestrator implements IAIRelevanceOrchestrator {

    constructor(
        private readonly _intentAnalysisService:      IIntentAnalysisService,
        private readonly _keywordExtractor:           IRelevanceScorerService,
        private readonly _aggregator:                 ICandidateAggregator,
        private readonly _semanticDiscoveryService:   ISemanticCandidateDiscoveryService,
        private readonly _relevanceEngine:            IRelevanceEngine,
        private readonly _assemblyService:            IContextAssemblyService,
        private readonly _queryService:               IWorkspaceQueryService,
        private readonly _explainabilityService:      IExplainabilityService,
        private readonly _smartContextService:        ISmartContextGenerationService,
        private readonly _validationService:           IPipelineValidationService,
        private readonly _entityMatchService:         EntityMatchService,
        private readonly _dependencyAwareRanker:      DependencyAwareRanker,
        private readonly _logger:                     ILogger,
    ) {}

    // ── IAIRelevanceOrchestrator ──────────────────────────────────────────────

    run(request: AIRequest, _cancellationToken?: CancellationToken): AIResponse {
        const totalStart = Date.now();
        this._logger.info(`[AIRelevanceOrchestrator] Pipeline started — "${request.prompt}"`);

        // ── Phase 0: Intent Analysis ─────────────────────────────────────────
        const p0Start        = Date.now();
        let intentAnalysis: IntentAnalysis | null = null;
        try {
            intentAnalysis = this._intentAnalysisService.analyze({ prompt: request.prompt });
        } catch {
            // non-fatal — pipeline continues without intent data
        }
        const intentAnalysisMs = Date.now() - p0Start;
        this._logger.info(
            `[AIRelevanceOrchestrator] Phase 0 — intent: ${intentAnalysis?.primaryIntent ?? 'Unknown'}, ` +
            `confidence: ${intentAnalysis?.confidence ?? 0} in ${intentAnalysisMs}ms`
        );

        // ── Phase 1: Keyword Extraction (enhanced with intent synonyms) ───────
        const p1Start     = Date.now();
        const baseKeywords = this._keywordExtractor.extractKeywords(request.prompt);
        // Merge base keywords with canonical terms from intent synonym expansion
        const intentTerms  = intentAnalysis
            ? intentAnalysis.keywords.flatMap(k => [k.normalized, k.canonical]).filter(t => t.length > 1)
            : [];
        const keywords = [...new Set([...baseKeywords, ...intentTerms])];
        const keywordExtractionMs = Date.now() - p1Start;
        this._logger.info(`[AIRelevanceOrchestrator] Phase 1 — ${keywords.length} keyword(s) in ${keywordExtractionMs}ms`);

        // ── Phase 2: Candidate Generation ─────────────────────────────────────
        const p2Start      = Date.now();
        const wsSummary    = this._queryService.getWorkspaceSummary();
        const indexVersion = wsSummary.indexedAt;

        const candidateRequest: CandidateRequest = {
            ...defaultCandidateRequest(request.prompt, keywords, wsSummary, indexVersion, null),
            filters:       request.filters,
            maxCandidates: request.maxCandidates,
        };

        const { candidates } = this._aggregator.aggregate(candidateRequest);
        const candidateRetrievalMs = Date.now() - p2Start;
        this._logger.info(`[AIRelevanceOrchestrator] Phase 2 — ${candidates.length} candidate(s) in ${candidateRetrievalMs}ms`);

        // ── Phase 2.5: Semantic Candidate Discovery ─────────────────────────
        const p25Start = Date.now();
        let semanticDiscovery: SemanticDiscoveryResult | null = null;
        let semanticCandidates: Candidate[] = [];
        try {
            semanticDiscovery = this._semanticDiscoveryService.discover({
                prompt: request.prompt,
                keywords,
                maxCandidates: Math.max(request.maxCandidates, 150),
                indexVersion,
                graphVersion: null,
                intentAnalysis,
            });

            semanticCandidates = semanticDiscovery.candidates.map(c => ({
                relativePath:        c.relativePath,
                fileName:            c.fileName,
                language:            c.language,
                estimatedTokenCount: c.estimatedTokenCount,
                symbolCount:         c.symbolCount,
                lineCount:           c.lineCount,
                sources: [{
                    providerName: 'SemanticCandidateDiscovery',
                    sourceType: CandidateSourceType.Semantic,
                    confidence: c.confidence,
                }],
                mergedConfidence: c.confidence,
            }));
        } catch (err) {
            this._logger.error(
                `[AIRelevanceOrchestrator] Phase 2.5 failed: ${String(err)}`,
                err instanceof Error ? err : undefined,
            );
        }
        const semanticDiscoveryMs = Date.now() - p25Start;
        this._logger.info(
            `[AIRelevanceOrchestrator] Phase 2.5 — ${semanticCandidates.length} semantic candidate(s) in ${semanticDiscoveryMs}ms`,
        );

        const mergedCandidates = this.mergeCandidates(candidates, semanticCandidates);

        // ── Phase 3: Relevance Ranking ─────────────────────────────────────────
        const p3Start  = Date.now();
        const fileMap  = new Map(this._queryService.getFiles().map(f => [f.relativePath, f]));

        const relevanceCandidates: RelevanceCandidate[] = mergedCandidates
            .map(c => {
                const file = fileMap.get(c.relativePath);
                return file ? { file } : null;
            })
            .filter((c): c is RelevanceCandidate => c !== null);

        const relevanceContext = this._relevanceEngine.buildContext(request.prompt, {
            intentAnalysis,
        });
        const rankedCandidates = this._relevanceEngine.score(relevanceContext, relevanceCandidates);
        const rankingMs        = Date.now() - p3Start;
        this._logger.info(`[AIRelevanceOrchestrator] Phase 3 — ${rankedCandidates.length} ranked in ${rankingMs}ms`);

        // ── Phase 3.5: Entity-Aware Re-ranking ────────────────────────────────
        const p35Start = Date.now();
        let entityAnalysis: EntityAnalysisResult | null = null;
        let entityRankedCandidates = rankedCandidates;
        let entityInjectedCount = 0;
        try {
            const entities = intentAnalysis?.entities ?? [];
            if (entities.length > 0) {
                entityAnalysis = this._entityMatchService.analyzeEntities(entities, this._queryService);

                // ── Step A: Inject entity-matched files that Phase 2/3 missed ──
                // applyEntityBoosts can only raise scores for files already in
                // the list.  If the entity file never became a candidate
                // (e.g. no keyword overlap), we must forcibly add it.
                const existingPaths = new Set(entityRankedCandidates.map(r => r.candidate.file.relativePath));
                const toInject: typeof rankedCandidates = [];

                for (const match of entityAnalysis.entities) {
                    if (match.matchStatus !== 'NotFound' && match.relativePath && !existingPaths.has(match.relativePath)) {
                        const file = this._queryService.getFile(match.relativePath);
                        if (file) {
                            toInject.push({
                                candidate:   { file },
                                finalScore:  match.boostScore,
                                scores:      [],
                                confidence:  match.similarity,
                                explanation: `Entity match: ${match.entityValue} (${match.matchStatus}, ${match.similarity}%)`,
                            });
                            existingPaths.add(match.relativePath);
                        }
                    }
                }

                // ── Step B: Inject closest-match files for NotFound entities ──
                // When an entity is completely absent from the workspace, surface
                // the top-3 semantically-closest files rather than letting
                // generic infrastructure files dominate the context.
                for (const match of entityAnalysis.entities.filter(m => m.matchStatus === 'NotFound')) {
                    const closest = this._entityMatchService.getTopSimilarFiles(
                        match.entityValue, this._queryService, 3,
                    );
                    for (const c of closest) {
                        if (existingPaths.has(c.relativePath)) { continue; }
                        const file = this._queryService.getFile(c.relativePath);
                        if (!file) { continue; }
                        // Fallback score: proportional to similarity but capped
                        // below the fuzzy-match tier so exact matches still win.
                        const fallbackScore = Math.round(c.similarity * FALLBACK_SCORE_FACTOR);
                        toInject.push({
                            candidate:   { file },
                            finalScore:  fallbackScore,
                            scores:      [],
                            confidence:  c.similarity,
                            explanation: `Closest match for "${match.entityValue}" (${c.similarity}% similarity)`,
                        });
                        existingPaths.add(c.relativePath);
                    }
                }

                if (toInject.length > 0) {
                    entityRankedCandidates = [...entityRankedCandidates, ...toInject];
                    entityInjectedCount = toInject.length;
                }

                // ── Step C: Apply entity score boosts ────────────────────────
                entityRankedCandidates = EntityMatchService.applyEntityBoosts(
                    entityRankedCandidates, entityAnalysis,
                );
            }

            // Generic-file penalty is always applied (even when no entities exist).
            // Must run AFTER entity boosts so exempt paths are correctly excluded.
            entityRankedCandidates = EntityMatchService.applyGenericFilePenalty(
                entityRankedCandidates, entityAnalysis, keywords,
            );
        } catch (err) {
            // non-fatal — revert to normal ranking
            entityRankedCandidates = rankedCandidates;
            this._logger.error(
                `[AIRelevanceOrchestrator] Phase 3.5 failed: ${String(err)}`,
                err instanceof Error ? err : undefined,
            );
        }
        const entityMatchMs = Date.now() - p35Start;
        this._logger.info(
            `[AIRelevanceOrchestrator] Phase 3.5 — ` +
            `${entityAnalysis?.exactMatchCount ?? 0} exact / ` +
            `${entityAnalysis?.fuzzyMatchCount ?? 0} fuzzy / ` +
            `${entityAnalysis?.notFoundCount ?? 0} not-found entity matches in ${entityMatchMs}ms`,
        );

        // ── Phase 3.6: Adaptive Context Budget Strategy ───────────────────────
        let contextBudgetStrategy: ContextBudgetStrategyResult | null = null;
        try {
            contextBudgetStrategy = ContextBudgetStrategy.select(intentAnalysis, entityAnalysis);
            this._logger.info(
                `[AIRelevanceOrchestrator] Phase 3.6 — ` +
                `budget mode: ${contextBudgetStrategy.mode}, ` +
                `scope: ${contextBudgetStrategy.targetScope}, ` +
                `maxFiles: ${contextBudgetStrategy.maxFiles}, ` +
                `maxTokens: ${contextBudgetStrategy.maxTokens}`,
            );
        } catch (err) {
            this._logger.error(
                `[AIRelevanceOrchestrator] Phase 3.6 failed: ${String(err)}`,
                err instanceof Error ? err : undefined,
            );
        }

        // Apply strategy overrides to the assembly options
        const effectiveMaxFiles  = contextBudgetStrategy?.maxFiles  ?? request.options.maxFiles;
        const effectiveMaxTokens = contextBudgetStrategy?.maxTokens
            ? contextBudgetStrategy.maxTokens
            : request.tokenBudget;
        const effectiveOptions = {
            ...request.options,
            maxFiles: effectiveMaxFiles,
        };

        // ── Phase 3.7: Dependency-Aware Re-ranking ────────────────────────────
        const p37Start = Date.now();
        let finalRankedCandidates = entityRankedCandidates;
        let fileRoles:         Map<string, FileRole>   = new Map();
        let dependencyChain:   DependencyChainResult | null = null;
        let depRankingApplied  = false;
        try {
            const depResult = this._dependencyAwareRanker.rerank(
                entityRankedCandidates,
                entityAnalysis,
                contextBudgetStrategy,
            );
            finalRankedCandidates = depResult.rerankedCandidates;
            fileRoles             = depResult.fileRoles;
            dependencyChain       = depResult.dependencyChain.isAvailable
                ? depResult.dependencyChain
                : null;
            depRankingApplied     = depResult.fileRoles.size > 0;
        } catch (err) {
            this._logger.error(
                `[AIRelevanceOrchestrator] Phase 3.7 failed: ${String(err)}`,
                err instanceof Error ? err : undefined,
            );
        }
        const dependencyRankingMs = Date.now() - p37Start;
        this._logger.info(
            `[AIRelevanceOrchestrator] Phase 3.7 — ` +
            `dep-aware ranking: ${depRankingApplied}, ` +
            `chain nodes: ${dependencyChain?.nodes.length ?? 0}, ` +
            `roles classified: ${fileRoles.size}, ${dependencyRankingMs}ms`,
        );

        // ── Phase 4: Context Assembly ──────────────────────────────────────────
        const p4Start  = Date.now();
        const budget   = this._assemblyService.createBudget(effectiveMaxTokens);

        const ctxRequest: ContextRequest = {
            prompt:           request.prompt,
            rankedCandidates: finalRankedCandidates,
            budget,
            options:          effectiveOptions,
            indexVersion,
            graphVersion:     null,
        };

        const contextPackage     = this._assemblyService.assemble(ctxRequest);
        const contextAssemblyMs  = Date.now() - p4Start;
        this._logger.info(`[AIRelevanceOrchestrator] Phase 4 — ${contextPackage.summary.totalFilesIncluded} file(s), ~${contextPackage.summary.estimatedTotalTokens} tokens in ${contextAssemblyMs}ms`);

        // ── Phase 5: Explainability ────────────────────────────────────────────
        const p5Start = Date.now();
        let explanationResult = null;
        try {
            explanationResult = this._explainabilityService.explain({
                prompt:           request.prompt,
                intentAnalysis,
                rankedCandidates: finalRankedCandidates,
                contextPackage,
                entityAnalysis,
                topN:             contextPackage.summary.totalFilesIncluded,
            });
        } catch {
            // non-fatal — pipeline returns without explanation data
        }
        const explainabilityMs = Date.now() - p5Start;
        this._logger.info(`[AIRelevanceOrchestrator] Phase 5 — ${explanationResult?.statistics.filesExplained ?? 0} file(s) explained in ${explainabilityMs}ms`);

        // ── Phase 6: Smart Context Generation ────────────────────────────────
        const p6Start = Date.now();
        let smartContext = null;
        try {
            smartContext = this._smartContextService.generate({
                prompt:           request.prompt,
                intentAnalysis,
                rankedCandidates: finalRankedCandidates,
                contextPackage,
                budget:           budget,
                topN:             contextPackage.summary.totalFilesIncluded,
            });
        } catch {
            // non-fatal — pipeline returns without smart context data
        }
        const smartContextMs = Date.now() - p6Start;
        this._logger.info(
            `[AIRelevanceOrchestrator] Phase 6 — ${smartContext?.statistics.filesProcessed ?? 0} file(s) processed, ` +
            `${smartContext?.summary.tokenReductionPct.toFixed(1) ?? 0}% token reduction, ${smartContextMs}ms`
        );

        // ── Phase 7: Pipeline Validation (read-only diagnostics) ───────────────
        const p7Start = Date.now();
        let pipelineValidation = null;
        try {
            pipelineValidation = this._validationService.validate({
                prompt:           request.prompt,
                pipelineVersion:  PIPELINE_VERSION,
                ranAt:            new Date().toISOString(),
                phaseTimings: {
                    [PipelineStage.IntentAnalysis]:      intentAnalysisMs,
                    [PipelineStage.KeywordExtraction]:   keywordExtractionMs,
                    [PipelineStage.CandidateGeneration]: candidateRetrievalMs,
                    [PipelineStage.SemanticDiscovery]:   semanticDiscoveryMs,
                    [PipelineStage.RelevanceRanking]:    rankingMs,
                    [PipelineStage.ContextAssembly]:     contextAssemblyMs,
                    [PipelineStage.Explainability]:      explainabilityMs,
                    [PipelineStage.SmartContext]:        smartContextMs,
                },
                intentAnalysis,
                keywords,
                candidates: mergedCandidates,
                rankedCandidates: finalRankedCandidates,
                contextPackage,
                explanationResult,
                smartContext,
            });
        } catch {
            // non-fatal — pipeline returns without validation data
        }
        const validationMs = Date.now() - p7Start;
        this._logger.info(
            `[AIRelevanceOrchestrator] Phase 7 — health: ${pipelineValidation?.health.label ?? 'n/a'} ` +
            `(${pipelineValidation?.health.score ?? 0}/100), ${validationMs}ms`
        );

        const totalMs = Date.now() - totalStart;
        this._logger.info(
            `[AIRelevanceOrchestrator] Pipeline finished — ` +
            `${mergedCandidates.length} candidates, ${finalRankedCandidates.length} ranked, ` +
            `${contextPackage.summary.totalFilesIncluded} context files, ` +
            `~${contextPackage.summary.estimatedTotalTokens} tokens, ${totalMs}ms total`
        );

        // Cache hit ratio: estimated from phases that expose cache hit flags
        const cacheHits = (explanationResult?.statistics.cacheHit ? 1 : 0) +
                          (smartContext?.statistics.cacheHit ? 1 : 0);
        const cacheHitRatio = Math.round((cacheHits / 7) * 100);

        const statistics: AIExecutionStatistics = {
            intentAnalysisMs,
            keywordExtractionMs,
            candidateRetrievalMs,
            semanticDiscoveryMs,
            rankingMs:        rankingMs + entityMatchMs + dependencyRankingMs,
            contextAssemblyMs,
            explainabilityMs,
            smartContextMs,
            validationMs,
            cacheHitRatio,
            warningCount: pipelineValidation?.health.totalWarnings ?? 0,
            errorCount:   pipelineValidation?.health.totalErrors   ?? 0,
            totalMs,
            candidateCount:   mergedCandidates.length,
            rankedCount:      finalRankedCandidates.length,
            contextFileCount: contextPackage.summary.totalFilesIncluded,
            estimatedTokens:  contextPackage.summary.estimatedTotalTokens,
        };

        return {
            request,
            intentAnalysis,
            keywords,
            candidates: mergedCandidates,
            semanticDiscovery,
            rankedCandidates: finalRankedCandidates,
            contextPackage,
            explanationResult,
            smartContext,
            pipelineValidation,
            entityAnalysis,
            contextBudgetStrategy,
            fileRoles:          fileRoles.size > 0 ? fileRoles : null,
            dependencyChain:    dependencyChain,
            copilotPrompt:      null,
            copilotStatistics:  null,
            copilotWorkflow:    null,
            statistics,
            pipelineVersion: PIPELINE_VERSION,
            ranAt: new Date().toISOString(),
            diagnostics: {
                pipelineVersion:   PIPELINE_VERSION,
                startedAt:         new Date(Date.now() - totalMs).toISOString(),
                promptPreview:     request.prompt.substring(0, 120),
                detectedIntent:    intentAnalysis?.primaryIntent ?? null,
                intentConfidence:  intentAnalysis?.confidence   ?? 0,
                keywordCount:      keywords.length,
                timings: {
                    intentAnalysisMs,
                    keywordExtractionMs,
                    candidateRetrievalMs,
                    semanticDiscoveryMs,
                    rankingMs,
                    entityRankingMs:      entityMatchMs,
                    budgetStrategyMs:     0,
                    dependencyRankingMs,
                    assemblyMs:           contextAssemblyMs,
                    explainabilityMs,
                    smartContextMs,
                    validationMs,
                    totalMs,
                },
                candidateCounts: {
                    beforeDedup:      candidates.length + semanticCandidates.length,
                    afterDedup:       mergedCandidates.length,
                    excludedByRule:   0,
                    afterFiltering:   rankedCandidates.length,
                    finalRanked:      finalRankedCandidates.length,
                    entityInjected:   entityInjectedCount,
                },
                rankingDiagnostics: {
                    entityBoostsApplied:    entityAnalysis?.exactMatchCount ?? 0 + (entityAnalysis?.fuzzyMatchCount ?? 0),
                    genericPenaltiesApplied: 0,
                    topFiles: finalRankedCandidates
                        .slice(0, 5)
                        .map(r => ({ relativePath: r.candidate.file.relativePath, finalScore: r.finalScore })),
                    perFileDetails: depRankingApplied
                        ? finalRankedCandidates.slice(0, 20).map(r => {
                            const role = fileRoles.get(r.candidate.file.relativePath) ?? 'Dependency';
                            return {
                                relativePath:    r.candidate.file.relativePath,
                                role,
                                rankingSource:   depRankingApplied ? 'Dependency' : 'Semantic' as const,
                                entityScore:     0,
                                dependencyScore: r.finalScore,
                                semanticScore:   r.finalScore,
                                finalScore:      r.finalScore,
                                dependencyDistance: 1,
                            };
                        })
                        : [],
                    dependencyRankingApplied: depRankingApplied,
                },
                contextStats: {
                    filesIncluded:      contextPackage.summary.totalFilesIncluded,
                    estimatedTokens:    contextPackage.summary.estimatedTotalTokens,
                    tokenBudget:        request.tokenBudget,
                    budgetConsumedPct:  request.tokenBudget > 0
                        ? Math.round((contextPackage.summary.estimatedTotalTokens / request.tokenBudget) * 100)
                        : 0,
                },
                entityDiagnostics: {
                    totalExtracted:      entityAnalysis?.entities.length      ?? 0,
                    exactMatches:        entityAnalysis?.exactMatchCount       ?? 0,
                    fuzzyMatches:        entityAnalysis?.fuzzyMatchCount       ?? 0,
                    notFound:            entityAnalysis?.notFoundCount         ?? 0,
                    fallbackFilesInjected: entityInjectedCount,
                },
                completed: true,
            } satisfies PipelineDiagnosticsReport,
        };
    }

    private mergeCandidates(base: Candidate[], semantic: Candidate[]): Candidate[] {
        const map = new Map<string, Candidate>();

        for (const c of base) {
            map.set(c.relativePath, c);
        }

        for (const c of semantic) {
            const existing = map.get(c.relativePath);
            if (!existing) {
                map.set(c.relativePath, c);
                continue;
            }

            const mergedSources: CandidateSource[] = [
                ...existing.sources,
                ...c.sources.filter(s => !existing.sources.some(es =>
                    es.providerName === s.providerName &&
                    es.sourceType === s.sourceType &&
                    es.confidence === s.confidence,
                )),
            ];

            const mergedConfidence = Math.max(
                existing.mergedConfidence,
                c.mergedConfidence,
                ...mergedSources.map(s => s.confidence),
            );

            map.set(c.relativePath, {
                ...existing,
                sources: mergedSources,
                mergedConfidence,
            });
        }

        return Array.from(map.values())
            .sort((a, b) => b.mergedConfidence - a.mergedConfidence)
            .slice(0, Math.max(base.length + semantic.length, 1));
    }
}
