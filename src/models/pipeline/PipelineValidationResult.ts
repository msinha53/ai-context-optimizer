import { PipelineValidationRequest } from './PipelineValidationRequest';
import { PipelineStageResult }       from './PipelineStageResult';
import { PipelineHealth }            from './PipelineHealth';
import { PipelineBenchmark }         from './PipelineBenchmark';
import { PipelineExecutionTrace }    from './PipelineExecutionTrace';
import { PipelineDiagnostic }        from './PipelineDiagnostic';
import { PipelineIssue }             from './PipelineIssue';
import { PipelineRecommendation }    from './PipelineRecommendation';
import { PipelinePerformanceSummary } from './PipelinePerformanceSummary';

/**
 * Complete result of a single IPipelineValidationService.validate() call.
 *
 * Everything is read-only diagnostics — nothing in this object modifies
 * pipeline output, rankings, context assembly, or candidate selection.
 */
export interface PipelineValidationResult {
    /** The request that produced this result. */
    readonly request:         PipelineValidationRequest;
    /** One result per registered IPipelineStageValidator, in execution order. */
    readonly stageResults:    PipelineStageResult[];
    /** Aggregate health assessment across all stages. */
    readonly health:          PipelineHealth;
    /** Per-phase timing extracted from AIExecutionStatistics. */
    readonly benchmark:       PipelineBenchmark;
    /** Ordered execution timeline for dashboard visualisation. */
    readonly trace:           PipelineExecutionTrace;
    /** Key-value diagnostic observations from all stages. */
    readonly diagnostics:     PipelineDiagnostic[];
    /** All issues raised across all stages, sorted by severity. */
    readonly issues:          PipelineIssue[];
    /** Actionable recommendations derived from issues and metrics. */
    readonly recommendations: PipelineRecommendation[];
    /** Aggregated performance statistics. */
    readonly performance:     PipelinePerformanceSummary;
    /** ISO 8601 timestamp when validation completed. */
    readonly validatedAt:     string;
    /** Wall-clock time for the full validation pass in milliseconds. */
    readonly validationMs:    number;
}
