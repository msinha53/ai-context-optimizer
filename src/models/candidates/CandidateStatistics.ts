/**
 * Aggregate statistics produced by CandidateAggregator after executing all
 * providers and merging results.
 */
export interface CandidateStatistics {
    /** Number of providers that were executed (including failed ones). */
    readonly providersExecuted:          number;
    /** Total candidates returned across all providers before deduplication. */
    readonly candidatesRetrieved:        number;
    /** Number of candidates removed because they were already in the merged set. */
    readonly duplicatesRemoved:          number;
    /** Number of unique candidates after merging and applying maxCandidates. */
    readonly mergedCandidates:           number;
    /** Average mergedConfidence (0–100) across all merged candidates. */
    readonly averageRetrievalConfidence: number;
    /** Sum of all provider retrievalTimeMs values. */
    readonly totalTimeMs:                number;
    /** Candidate count per provider name (before deduplication). */
    readonly perProviderCounts:          Readonly<Record<string, number>>;
}
