import * as vscode from 'vscode';
import { ICommand }                    from '../models/ICommand';
import { Constants }                   from '../utils/Constants';
import { ILogger }                     from '../models/ILogger';
import { IDashboardStore }             from '../models/DashboardState';
import { IAIRelevanceOrchestrator }    from '../interfaces/orchestrator/IAIRelevanceOrchestrator';
import { IWorkspaceQueryService }      from '../interfaces/query/IWorkspaceQueryService';
import { defaultAIRequest }            from '../models/orchestrator/AIRequest';
import { TokenBudget }                 from '../models/context/ContextBudget';
import { ScoringResult }               from '../models/relevance/ScoringResult';

export class RunAIPipelineCommand implements ICommand {

    readonly commandId = Constants.Commands.RUN_AI_PIPELINE;

    constructor(
        private readonly orchestrator:    IAIRelevanceOrchestrator,
        private readonly queryService:    IWorkspaceQueryService,
        private readonly dashboardStore:  IDashboardStore,
        private readonly logger:          ILogger,
    ) {}

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const d = vscode.commands.registerCommand(this.commandId, (...args: unknown[]) =>
            this.execute(...args)
        );
        context.subscriptions.push(d);
        return d;
    }

    async execute(...args: unknown[]): Promise<void> {
        let prompt       = typeof args[0] === 'string' ? args[0].trim() : '';
        const budgetArg  = typeof args[1] === 'number' ? args[1] : undefined;

        if (!prompt) {
            const input = await vscode.window.showInputBox({
                title:          'AI Context Optimizer – Run AI Pipeline',
                prompt:         'Describe your task to assemble the most relevant context',
                placeHolder:    'Fix the authentication service',
                ignoreFocusOut: true,
            });
            prompt = input?.trim() ?? '';
        }

        if (!prompt) { return; }

        if (!this.queryService.isIndexAvailable()) {
            vscode.window.showWarningMessage(
                'AI Context Optimizer: Please build the semantic index first (Index Workspace).'
            );
            return;
        }

        const tokenBudget = budgetArg ?? TokenBudget.Budget16K;
        this.logger.info(`[RunAIPipelineCommand] running pipeline for: "${prompt}" (budget: ${tokenBudget})`);

        try {
            const request  = defaultAIRequest(prompt, tokenBudget);
            const response = this.orchestrator.run(request);
            const stats    = response.statistics;
            const rankingReasons = this.buildRankingReasons(response.rankedCandidates);
            const factorCounts = this.computeTopRankingFactors(response.rankedCandidates);
            const domainMeta = this.extractDomainMetadata(response.rankedCandidates);

            this.dashboardStore.recordAIPipeline({
                executionTimeMs:  stats.totalMs,
                candidateCount:   stats.candidateCount,
                rankedCount:      stats.rankedCount,
                contextFileCount: stats.contextFileCount,
                estimatedTokens:  stats.estimatedTokens,
                detectedDomain:   domainMeta.domain,
                domainConfidence: domainMeta.confidence,
                detectedTechnologies: response.intentAnalysis?.technologies.map(t => String(t)) ?? [],
                topRankingFactors: factorCounts,
                rankingReasons,
                ranAt:            response.ranAt,
            });

            if (response.semanticDiscovery) {
                const sd = response.semanticDiscovery;
                const activeSignals = Object.entries(sd.statistics.signalHits)
                    .filter(([, count]) => count > 0)
                    .sort((a, b) => b[1] - a[1])
                    .map(([name]) => name)
                    .slice(0, 10);

                this.dashboardStore.recordSemanticDiscovery({
                    candidateCount:             sd.statistics.candidatesDiscovered,
                    durationMs:                 sd.statistics.durationMs,
                    discoverySignals:           activeSignals,
                    businessVocabularyMatches:  sd.statistics.vocabularyMatches,
                    businessEntityMatches:      sd.statistics.businessEntityMatches,
                    folderMatches:              sd.statistics.folderMatches,
                    dependencyMatches:          sd.statistics.dependencyMatches,
                    crossLayerMatches:          sd.statistics.crossLayerMatches,
                    namespaceMatches:           sd.statistics.namespaceMatches,
                    technologyMatches:          sd.statistics.technologyMatches,
                    domainMatches:              sd.statistics.domainMatches,
                    crossLayerRelationships:    sd.statistics.crossLayerRelationships,
                    expandedKeywordCount:       sd.statistics.expandedKeywordCount,
                    ranAt:                      response.ranAt,
                });

                this.dashboardStore.recordFeatureUnderstanding({
                    detectedFeature:            sd.featureAnalysis.detectedFeature,
                    detectedBusinessEntity:     sd.featureAnalysis.detectedBusinessEntity,
                    detectedTechnologies:       sd.featureAnalysis.detectedTechnologies,
                    detectedOperations:         sd.featureAnalysis.detectedOperations,
                    businessVocabularyMatches:  sd.featureAnalysis.businessVocabularyMatches,
                    discoveryTimeMs:            sd.statistics.featureAnalysisMs,
                    candidateCount:             sd.statistics.candidatesDiscovered,
                    discoverySignals:           activeSignals,
                    crossLayerRelationships:    sd.statistics.crossLayerRelationships,
                    analysedAt:                 sd.featureAnalysis.analysedAt,
                });
            }

            this.dashboardStore.recordCandidatePipeline({
                providersExecuted:          5,
                candidatesRetrieved:        response.candidates.length,
                duplicatesRemoved:          0,
                mergedCandidates:           response.candidates.length,
                averageRetrievalConfidence: response.rankedCandidates.length > 0
                    ? Math.round(
                        response.rankedCandidates.reduce((s, r) => s + r.confidence, 0) /
                        response.rankedCandidates.length
                    )
                    : 0,
                perProviderCounts:          {},
                totalTimeMs:                stats.candidateRetrievalMs,
                ranAt:                      response.ranAt,
            });

            const pkg = response.contextPackage;
            this.dashboardStore.recordContextPackage({
                filesSelected:      pkg.summary.totalFilesIncluded,
                filesExcluded:      pkg.summary.totalFilesExcluded,
                coveragePct:        pkg.summary.coveragePct,
                qualityScore:       pkg.summary.qualityScore,
                estimatedTokens:    pkg.summary.estimatedTotalTokens,
                tokenBudget:        pkg.budget.maxTokens,
                tokenBudgetUsedPct: pkg.summary.tokenBudgetUsedPct,
                topExcluded:        pkg.summary.excludedFiles.slice(0, 5).map(ef => ({
                    relativePath: ef.relativePath,
                    reason:       ef.reason,
                })),
                assembledAt:        pkg.assembledAt,
                elapsedMs:          stats.contextAssemblyMs,
            });

            if (response.intentAnalysis) {
                const ia = response.intentAnalysis;
                this.dashboardStore.recordIntentAnalysis({
                    primaryIntent:   ia.primaryIntent,
                    secondaryIntent: ia.secondaryIntents[0] ?? '',
                    confidence:      ia.confidence,
                    technologies:    ia.technologies,
                    operations:      ia.operations,
                    keywords:        ia.keywords.map(k => k.canonical),
                    entities:        ia.entities.map(e => ({ value: e.value, type: e.type })),
                    matchedRules:    ia.matchedRules,
                    matchedAction:   ia.matchedAction,
                    matchedDomain:   ia.matchedDomain,
                    primaryReason:   ia.primaryReason,
                    warnings:        ia.warnings,
                    analysisMs:      ia.statistics.analysisMs,
                    analysedAt:      ia.analysedAt,
                });
            }

            if (response.explanationResult) {
                const er = response.explanationResult;
                this.dashboardStore.recordExplainability({
                    topFile:        er.items[0]?.relativePath ?? null,
                    topConfidence:  er.items[0]?.confidence ?? 0,
                    topReasons:     er.summary.topReasons.slice(0, 5).map(r => ({
                        category:   r.category,
                        reason:     r.reason,
                        confidence: r.confidence,
                        evidence:   r.evidence,
                    })),
                    shortSummary:   er.summary.shortSummary,
                    filesExplained: er.statistics.filesExplained,
                    reasonCount:    er.statistics.totalReasons,
                    generationMs:   er.statistics.generationMs,
                    generatedAt:    er.generatedAt,
                });
            }

            if (response.smartContext) {
                const sc = response.smartContext;
                this.dashboardStore.recordSmartContext({
                    filesProcessed:        sc.statistics.filesProcessed,
                    methodsIncluded:       sc.summary.totalMethodsIncluded,
                    dependenciesIncluded:  sc.summary.totalDependenciesIncluded,
                    configItemsIncluded:   sc.summary.totalConfigItemsIncluded,
                    estimatedTokensBefore: sc.summary.estimatedTokensBefore,
                    estimatedTokensAfter:  sc.summary.estimatedTokensAfter,
                    tokenReductionPct:     sc.summary.tokenReductionPct,
                    qualityScore:          sc.qualityScore.overall,
                    qualityRecommendations: sc.qualityScore.recommendations.slice(0, 3),
                    generationMs:          sc.statistics.generationMs,
                    generatedAt:           sc.generatedAt,
                });
            }

            if (response.pipelineValidation) {
                const pv = response.pipelineValidation;
                this.dashboardStore.recordPipelineValidation({
                    healthScore:     pv.health.score,
                    healthLabel:     pv.health.label,
                    stageCount:      pv.stageResults.length,
                    successCount:    pv.health.successfulStages,
                    warningCount:    pv.health.warningStages,
                    errorCount:      pv.health.failedStages,
                    skippedCount:    pv.health.skippedStages,
                    totalMs:         pv.validationMs,
                    cacheHitRatio:   pv.health.cacheHitRatio,
                    recommendations: pv.recommendations.slice(0, 5).map(r => r.message),
                    issues:          pv.issues.slice(0, 20).map(i => ({
                        stage:    i.stage,
                        severity: i.severity,
                        message:  i.message,
                    })),
                    validatedAt:     pv.validatedAt,
                });
            }

            vscode.window.showInformationMessage(
                `AI Context Optimizer: pipeline assembled ${stats.contextFileCount} file(s), ` +
                `~${stats.estimatedTokens.toLocaleString()} tokens in ${stats.totalMs}ms.`
            );

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.error(`[RunAIPipelineCommand] failed: ${msg}`);
            vscode.window.showErrorMessage(
                `AI Context Optimizer: AI pipeline failed — ${msg}`
            );
        }
    }

    private buildRankingReasons(ranked: ScoringResult[]): Array<{
        relativePath: string;
        score: number;
        reasons: string[];
    }> {
        return ranked.slice(0, 5).map(item => {
            const explanationLines = item.explanation
                .split('\n')
                .map(l => l.trim())
                .filter(l => l.startsWith('- '))
                .map(l => l.slice(2).trim());

            const fallbackReasons = item.scores
                .filter(s => s.rawScore > 0)
                .sort((a, b) => b.rawScore - a.rawScore)
                .slice(0, 4)
                .map(s => `${s.category}: ${s.rawScore}`);

            return {
                relativePath: item.candidate.file.relativePath,
                score: item.finalScore,
                reasons: (explanationLines.length > 0 ? explanationLines : fallbackReasons).slice(0, 6),
            };
        });
    }

    private computeTopRankingFactors(ranked: ScoringResult[]): string[] {
        const counts = new Map<string, number>();

        for (const item of ranked.slice(0, 10)) {
            for (const score of item.scores) {
                if (score.rawScore <= 0) { continue; }
                const key = String(score.category);
                counts.set(key, (counts.get(key) ?? 0) + 1);
            }
        }

        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([factor, count]) => `${factor} (${count})`);
    }

    private extractDomainMetadata(ranked: ScoringResult[]): {
        domain: string;
        confidence: number;
    } {
        for (const item of ranked.slice(0, 10)) {
            const lines = item.explanation.split('\n');
            for (const line of lines) {
                const domainMatch = line.match(/Domain:\s*([A-Za-z]+)/i);
                if (!domainMatch) { continue; }
                const confidenceMatch = line.match(/\((\d+)% confidence\)/i);
                return {
                    domain: domainMatch[1],
                    confidence: confidenceMatch ? Number(confidenceMatch[1]) : 0,
                };
            }
        }

        return { domain: 'Unknown', confidence: 0 };
    }
}
