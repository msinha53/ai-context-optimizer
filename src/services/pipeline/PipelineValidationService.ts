import { IPipelineValidationService } from '../../interfaces/pipeline/IPipelineValidationService';
import { IPipelineStageValidator }   from '../../interfaces/pipeline/IPipelineStageValidator';
import { IPipelineBenchmarkService } from '../../interfaces/pipeline/IPipelineBenchmarkService';
import { ILogger }                   from '../../models/ILogger';
import { PipelineValidationRequest } from '../../models/pipeline/PipelineValidationRequest';
import { PipelineValidationResult }  from '../../models/pipeline/PipelineValidationResult';
import { PipelineStageResult }       from '../../models/pipeline/PipelineStageResult';
import { PipelineIssue, PipelineIssueSeverity } from '../../models/pipeline/PipelineIssue';
import { PipelineHealth, PipelineHealthLabel }  from '../../models/pipeline/PipelineHealth';
import { PipelineDiagnostic }        from '../../models/pipeline/PipelineDiagnostic';
import { PipelineRecommendation }    from '../../models/pipeline/PipelineRecommendation';
import { PipelineStage }             from '../../models/pipeline/PipelineStage';

const SEVERITY_ORDER: Record<PipelineIssueSeverity, number> = { error: 0, warning: 1, info: 2 };

/**
 * Orchestrates all registered IPipelineStageValidator implementations and
 * assembles a complete read-only pipeline diagnostic report.
 *
 * Open/Closed Principle: adding new validators requires ZERO changes here.
 * Never reruns any pipeline phase.
 */
export class PipelineValidationService implements IPipelineValidationService {

    constructor(
        private readonly _validators:       IPipelineStageValidator[],
        private readonly _benchmarkService: IPipelineBenchmarkService,
        private readonly _logger:           ILogger,
    ) {}

    validate(request: PipelineValidationRequest): PipelineValidationResult {
        const startMs = Date.now();

        // ── 1. Run all stage validators ──────────────────────────────────────
        const stageResults: PipelineStageResult[] = [];

        for (const validator of this._validators) {
            try {
                stageResults.push(validator.validate(request));
            } catch (err) {
                this._logger.warn(
                    `[PipelineValidationService] Validator ${validator.stage} threw: ${err}`
                );
                stageResults.push({
                    stage:      validator.stage,
                    status:     'failed',
                    executionMs: 0,
                    inputCount:  0,
                    outputCount: 0,
                    issues:      [{
                        stage:    validator.stage,
                        severity: 'error',
                        code:     'VALIDATOR_EXCEPTION',
                        message:  `Validator threw an unexpected error: ${err}`,
                    }],
                    cacheUsed: false,
                    version:   validator.version,
                    notes:     [],
                });
            }
        }

        // ── 2. Flatten and sort all issues ───────────────────────────────────
        const issues: PipelineIssue[] = stageResults
            .flatMap(r => r.issues)
            .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

        // ── 3. Build health ──────────────────────────────────────────────────
        const health = this._buildHealth(stageResults, issues);

        // ── 4. Build diagnostics ─────────────────────────────────────────────
        const diagnostics = this._buildDiagnostics(request, stageResults);

        // ── 5. Build recommendations ─────────────────────────────────────────
        const recommendations = this._buildRecommendations(issues, health);

        // ── 6. Benchmark and performance ─────────────────────────────────────
        const finalValidationMs = Date.now() - startMs;

        // Build fake statistics-like object using phase timings from request
        const artificialStats = {
            intentAnalysisMs:     request.phaseTimings[PipelineStage.IntentAnalysis]      ?? 0,
            keywordExtractionMs:  request.phaseTimings[PipelineStage.KeywordExtraction]   ?? 0,
            candidateRetrievalMs: request.phaseTimings[PipelineStage.CandidateGeneration] ?? 0,
            semanticDiscoveryMs:  request.phaseTimings[PipelineStage.SemanticDiscovery]   ?? 0,
            rankingMs:            request.phaseTimings[PipelineStage.RelevanceRanking]    ?? 0,
            contextAssemblyMs:    request.phaseTimings[PipelineStage.ContextAssembly]     ?? 0,
            explainabilityMs:     request.phaseTimings[PipelineStage.Explainability]      ?? 0,
            smartContextMs:       request.phaseTimings[PipelineStage.SmartContext]        ?? 0,
            totalMs: Object.values(request.phaseTimings as Record<string, number>)
                           .reduce((sum, v) => sum + v, 0),
            // Other fields not needed by benchmark service
        } as import('../../models/orchestrator/AIExecutionStatistics').AIExecutionStatistics;

        const benchmark   = this._benchmarkService.measureBenchmark(artificialStats, finalValidationMs);
        const performance = this._benchmarkService.buildPerformanceSummary(stageResults);
        const trace       = this._benchmarkService.buildExecutionTrace(
            stageResults, request.ranAt, request.ranAt,
        );

        return {
            request,
            stageResults,
            health,
            benchmark,
            trace,
            diagnostics,
            issues,
            recommendations,
            performance,
            validatedAt:  new Date().toISOString(),
            validationMs: finalValidationMs,
        };
    }

    // ── Private helpers ──────────────────────────────────────────────────────

    private _buildHealth(
        stageResults: PipelineStageResult[],
        issues: PipelineIssue[],
    ): PipelineHealth {
        const totalStages    = stageResults.length;
        const successfulStages = stageResults.filter(r => r.status === 'completed').length;
        const warningStages  = stageResults.filter(r => r.status === 'warning').length;
        const failedStages   = stageResults.filter(r => r.status === 'failed').length;
        const skippedStages  = stageResults.filter(r => r.status === 'skipped').length;
        const cacheHitCount  = stageResults.filter(r => r.cacheUsed).length;
        const cacheHitRatio  = totalStages > 0 ? (cacheHitCount / totalStages) * 100 : 0;

        const totalErrors   = issues.filter(i => i.severity === 'error').length;
        const totalWarnings = issues.filter(i => i.severity === 'warning').length;

        const base           = 100;
        const skippedPenalty = Math.min(skippedStages * 5, 25);
        const warningPenalty = Math.min(warningStages * 5, 25);
        const failedPenalty  = Math.min(failedStages * 15, 45);
        const errorPenalty   = Math.min(totalErrors * 8, 30);
        const warnPenalty    = Math.min(totalWarnings * 1, 10);
        const cacheBonus     = Math.min(Math.round(cacheHitRatio * 0.05), 5);
        const score          = Math.max(0, Math.min(100,
            base - skippedPenalty - warningPenalty - failedPenalty - errorPenalty - warnPenalty + cacheBonus
        ));

        const label: PipelineHealthLabel =
            score >= 90 ? 'Excellent' :
            score >= 75 ? 'Good'      :
            score >= 55 ? 'Fair'      :
            score >= 35 ? 'Poor'      : 'Critical';

        return {
            score:            Math.round(score),
            successfulStages, warningStages, failedStages, skippedStages,
            cacheHitRatio:    Math.round(cacheHitRatio),
            totalWarnings,    totalErrors,
            isHealthy:        score >= 75,
            label,
        };
    }

    private _buildDiagnostics(
        request:      PipelineValidationRequest,
        stageResults: PipelineStageResult[],
    ): PipelineDiagnostic[] {
        const d: PipelineDiagnostic[] = [];

        // Performance diagnostics from phase timings
        for (const [stageKey, ms] of Object.entries(request.phaseTimings)) {
            const stage = stageKey as PipelineStage;
            d.push({ stage, key: 'executionMs',  value: ms,    category: 'performance' });
        }

        // Per-stage output quality
        for (const r of stageResults) {
            d.push({ stage: r.stage, key: 'outputCount', value: r.outputCount, category: 'output'  });
            d.push({ stage: r.stage, key: 'inputCount',  value: r.inputCount,  category: 'input'   });
            d.push({ stage: r.stage, key: 'cacheUsed',   value: r.cacheUsed,   category: 'cache'   });
            d.push({ stage: r.stage, key: 'status',      value: r.status,      category: 'quality' });
        }

        // Smart context token quality
        if (request.smartContext) {
            d.push({
                stage:    PipelineStage.SmartContext,
                key:      'tokenReductionPct',
                value:    request.smartContext.statistics.tokenReductionPct,
                category: 'quality',
            });
            d.push({
                stage:    PipelineStage.SmartContext,
                key:      'qualityScore',
                value:    request.smartContext.qualityScore.overall,
                category: 'quality',
            });
        }

        return d;
    }

    private _buildRecommendations(
        issues:  PipelineIssue[],
        health:  PipelineHealth,
    ): PipelineRecommendation[] {
        const recs: PipelineRecommendation[] = [];

        for (const issue of issues) {
            if (issue.severity === 'error') {
                recs.push({
                    stage:    issue.stage,
                    priority: 'high',
                    message:  issue.message,
                    action:   issue.detail,
                });
            } else if (issue.severity === 'warning') {
                recs.push({
                    stage:    issue.stage,
                    priority: 'medium',
                    message:  issue.message,
                    action:   issue.detail,
                });
            }
        }

        if (!health.isHealthy) {
            recs.push({
                stage:    null,
                priority: 'high',
                message:  `Pipeline health is ${health.label} (${health.score}/100). Review stage errors and warnings.`,
            });
        }

        if (health.cacheHitRatio < 30 && health.totalErrors === 0) {
            recs.push({
                stage:    null,
                priority: 'low',
                message:  'Cache utilisation is low. Repeated queries on the same workspace may benefit from caching.',
            });
        }

        // Return top 10 recommendations, prioritised by severity
        return recs.slice(0, 10);
    }
}
