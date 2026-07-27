import { PipelineStage }       from './PipelineStage';
import { PipelineStageStatus } from './PipelineStageResult';

/**
 * Timing snapshot for one step in the execution trace.
 * Start and end are ms offsets from the pipeline start time.
 */
export interface PipelineTraceStep {
    readonly stage:      PipelineStage;
    /** Human-readable display label. */
    readonly label:      string;
    /** Millisecond offset from pipeline start time. */
    readonly startMs:    number;
    readonly endMs:      number;
    readonly durationMs: number;
    readonly status:     PipelineStageStatus;
}

/**
 * Ordered timeline of all pipeline stages for a single run.
 * Used to render a visual execution trace in the dashboard.
 */
export interface PipelineExecutionTrace {
    /** Ordered steps in execution order. */
    readonly steps:      PipelineTraceStep[];
    readonly totalMs:    number;
    /** ISO 8601 timestamp when the pipeline started. */
    readonly startedAt:  string;
    /** Unique pipeline run ID (ISO 8601 of the run, used as stable key). */
    readonly pipelineId: string;
}
