/**
 * Aggregate summary across all SmartContextFile entries in a result.
 *
 * Provides at-a-glance metrics for the dashboard and logging.
 */
export interface SmartContextSummary {
    readonly totalFilesProcessed:       number;
    readonly totalSectionsGenerated:    number;
    /** Total method items across all MethodGenerator sections. */
    readonly totalMethodsIncluded:      number;
    /** Total dependency items across all DependencyGenerator sections. */
    readonly totalDependenciesIncluded: number;
    /** Total configuration items across all ConfigurationGenerator sections. */
    readonly totalConfigItemsIncluded:  number;
    /** Sum of original token counts from the Context Assembly phase. */
    readonly estimatedTokensBefore:     number;
    /** Sum of smart-context section token counts after generation. */
    readonly estimatedTokensAfter:      number;
    /** (before − after) / before × 100, clamped to 0–100. */
    readonly tokenReductionPct:         number;
    /** Relative paths of the top 5 files by relevance score. */
    readonly topFiles:                  string[];
    /** Wall-clock time for the full generation pass in milliseconds. */
    readonly generationMs:              number;
}
