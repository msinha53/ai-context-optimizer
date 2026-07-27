import { PipelineStage } from './PipelineStage';
import { PipelineIssue } from './PipelineIssue';

/** Validation result for a single pipeline stage. */
export type PipelineStageStatus = 'completed' | 'warning' | 'failed' | 'skipped';

/**
 * The outcome of validating one stage of the AI pipeline.
 * Produced by each IPipelineStageValidator implementation.
 */
export interface PipelineStageResult {
    readonly stage:       PipelineStage;
    readonly status:      PipelineStageStatus;
    /** Wall-clock time the stage took, from AIExecutionStatistics. */
    readonly executionMs: number;
    /** Number of items entering this stage (e.g. candidates, files). */
    readonly inputCount:  number;
    /** Number of items produced by this stage. */
    readonly outputCount: number;
    /** All issues raised for this stage. */
    readonly issues:      PipelineIssue[];
    /** True if this stage read from a cache rather than recomputing. */
    readonly cacheUsed:   boolean;
    /** Validator version string (for diagnostics and audit). */
    readonly version:     string;
    /** Informational notes attached by the validator. */
    readonly notes:       string[];
}
