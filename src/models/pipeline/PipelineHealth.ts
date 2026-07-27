/**
 * Overall health classification label for a pipeline run.
 */
export type PipelineHealthLabel = 'Excellent' | 'Good' | 'Fair' | 'Poor' | 'Critical';

/**
 * Aggregate health assessment of a full pipeline run.
 *
 * The health score is INFORMATIONAL ONLY.
 * It must not affect pipeline output, rankings, or context assembly.
 *
 * Score formula (0–100):
 *   base        = (successfulStages / totalStages) × 70
 *   errorPenalty = min(totalErrors × 15, 50)
 *   warnPenalty  = min(totalWarnings × 4, 20)
 *   cacheBonus   = cacheHitRatio × 0.10
 *   score        = clamp(base − errorPenalty − warnPenalty + cacheBonus, 0, 100)
 */
export interface PipelineHealth {
    /** Weighted health score 0–100. */
    readonly score:            number;
    readonly successfulStages: number;
    readonly warningStages:    number;
    readonly failedStages:     number;
    readonly skippedStages:    number;
    /** Percentage of stages that used a cache (0–100). */
    readonly cacheHitRatio:    number;
    readonly totalWarnings:    number;
    readonly totalErrors:      number;
    /** True when score ≥ 70. */
    readonly isHealthy:        boolean;
    readonly label:            PipelineHealthLabel;
}
