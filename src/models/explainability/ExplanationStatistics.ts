/**
 * Performance and volume metrics for a single explainability pass.
 */
export interface ExplanationStatistics {
    /** Wall-clock time for the complete explanation pass (ms). */
    readonly generationMs:      number;
    /** Number of IExplanationProvider implementations executed. */
    readonly providersExecuted: number;
    /** Total explanation reasons generated across all files. */
    readonly totalReasons:      number;
    /** Per-category reason counts (category name → count). */
    readonly reasonsByCategory: Readonly<Record<string, number>>;
    /** Number of files that received explanations. */
    readonly filesExplained:    number;
    /** True when at least one ExplanationItem was served from cache. */
    readonly cacheHit:          boolean;
}
