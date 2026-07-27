import { PipelineStage } from './PipelineStage';

/**
 * Aggregated performance statistics across all pipeline stages.
 */
export interface PipelinePerformanceSummary {
    /** Average wall-clock time per stage, in ms. */
    readonly avgPhaseMs:       number;
    /** Highest single-stage execution time. */
    readonly maxPhaseMs:       number;
    /** Lowest single-stage execution time. */
    readonly minPhaseMs:       number;
    readonly slowestPhase:     PipelineStage | null;
    readonly fastestPhase:     PipelineStage | null;
    readonly totalMs:          number;
    readonly phasesCompleted:  number;
}
