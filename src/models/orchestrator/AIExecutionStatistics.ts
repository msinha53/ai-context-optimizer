/**
 * Per-phase timing and size metrics for a single orchestrator run.
 *
 * All durations are wall-clock milliseconds.
 * All counts are non-negative integers.
 */
export interface AIExecutionStatistics {
    /** Time to perform the full intent analysis (Phase 0). */
    readonly intentAnalysisMs:     number;
    /** Time to extract stop-word-filtered keywords from the prompt. */
    readonly keywordExtractionMs:  number;
    /** Time to execute all candidate providers and merge results. */
    readonly candidateRetrievalMs: number;
    /** Time to run semantic candidate discovery expansion. */
    readonly semanticDiscoveryMs:  number;
    /** Time to build the relevance context and score all candidates. */
    readonly rankingMs:            number;
    /** Time to assemble and budget the context package. */
    readonly contextAssemblyMs:    number;
    /** Wall-clock time for the full pipeline (all phases). */
    readonly totalMs:              number;
    /** Number of unique candidates returned by the candidate pipeline. */
    readonly candidateCount:       number;
    /** Number of candidates after relevance ranking. */
    readonly rankedCount:          number;
    /** Number of files included in the assembled context package. */
    readonly contextFileCount:     number;
    /** Estimated total tokens of the assembled context package. */
    readonly estimatedTokens:      number;
    /** Time to run the full explainability engine (Phase 5). */
    readonly explainabilityMs:     number;
    /** Time to run the Smart Context Generation engine (Phase 6). */
    readonly smartContextMs:       number;
    /** Time to run the Pipeline Validation layer (Phase 7). */
    readonly validationMs:         number;
    /** Percentage of stages that used a cache (0–100). */
    readonly cacheHitRatio:        number;
    /** Total warning-severity issues from pipeline validation. */
    readonly warningCount:         number;
    /** Total error-severity issues from pipeline validation. */
    readonly errorCount:           number;
}
