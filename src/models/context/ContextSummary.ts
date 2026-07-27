/**
 * Aggregate coverage and exclusion statistics for an assembled context package.
 */
export interface ContextSummary {
    readonly totalFilesIncluded:   number;
    readonly totalFilesExcluded:   number;
    /** Total number of candidates evaluated by the assembly engine. */
    readonly totalFilesEvaluated:  number;
    /** Percentage of evaluated files included: included / evaluated × 100. */
    readonly coveragePct:          number;
    /** Sum of estimatedTokens for all included files. */
    readonly estimatedTotalTokens: number;
    /** Percentage of the token budget consumed: tokens / budget × 100. */
    readonly tokenBudgetUsedPct:   number;
    /**
     * Percentage of direct-dependency files that were included.
     * 100% when no dependency graph is available (not applicable).
     */
    readonly dependencyCoverage:   number;
    /**
     * Multi-factor quality score (0-100) combining average relevance,
     * dependency coverage, token efficiency, and section diversity.
     */
    readonly qualityScore:         number;
    /** Files that were evaluated but excluded, with the reason. */
    readonly excludedFiles: Array<{
        readonly relativePath: string;
        readonly reason:       string;
    }>;
}
