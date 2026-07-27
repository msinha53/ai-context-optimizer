import { PipelineStage } from './PipelineStage';

/**
 * Category of a pipeline diagnostic entry.
 * Used for grouping and filtering in the dashboard.
 */
export type PipelineDiagnosticCategory =
    | 'performance'
    | 'quality'
    | 'cache'
    | 'input'
    | 'output';

/**
 * A key-value diagnostic observation from a single pipeline stage.
 * Diagnostics are purely informational — they never modify output.
 */
export interface PipelineDiagnostic {
    readonly stage:    PipelineStage;
    readonly key:      string;
    readonly value:    string | number | boolean | null;
    readonly category: PipelineDiagnosticCategory;
}
