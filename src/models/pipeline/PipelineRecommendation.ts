import { PipelineStage } from './PipelineStage';

/**
 * A human-readable, actionable recommendation for improving pipeline output.
 *
 * Recommendations are INFORMATIONAL ONLY.
 * They must never trigger re-runs or modify output.
 */
export interface PipelineRecommendation {
    /** Stage the recommendation relates to, or null for pipeline-wide recommendations. */
    readonly stage:    PipelineStage | null;
    readonly priority: 'high' | 'medium' | 'low';
    /** Brief human-readable recommendation message. */
    readonly message:  string;
    /** Optional specific action the user can take to address this recommendation. */
    readonly action?:  string;
}
