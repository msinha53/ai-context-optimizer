import { PipelineStage } from './PipelineStage';

/** Severity level for a pipeline issue. */
export type PipelineIssueSeverity = 'error' | 'warning' | 'info';

/**
 * A single diagnostic issue raised during pipeline validation.
 * Issues are informational — they never modify pipeline output.
 */
export interface PipelineIssue {
    /** The stage that raised this issue. */
    readonly stage:    PipelineStage;
    readonly severity: PipelineIssueSeverity;
    /** Short machine-readable code (e.g. 'INTENT_UNKNOWN', 'EMPTY_CANDIDATES'). */
    readonly code:     string;
    /** Human-readable description suitable for dashboard display. */
    readonly message:  string;
    /** Optional additional detail for logging or hover tooltips. */
    readonly detail?:  string;
}
