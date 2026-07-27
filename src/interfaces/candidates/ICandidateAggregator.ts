import { CandidateRequest }    from '../../models/candidates/CandidateRequest';
import { Candidate }           from '../../models/candidates/Candidate';
import { CandidateStatistics } from '../../models/candidates/CandidateStatistics';

/** Combined result returned by ICandidateAggregator.aggregate(). */
export interface AggregationResult {
    /** Deduplicated, merged candidates sorted by mergedConfidence descending. */
    readonly candidates:  Candidate[];
    readonly statistics:  CandidateStatistics;
}

/**
 * Executes all registered ICandidateProvider instances, merges and
 * deduplicates their results, and returns a single ranked candidate list.
 *
 * Design principles:
 * - CandidateAggregator MUST NOT instantiate providers directly (DI only).
 * - Adding or removing a provider requires zero changes here (OCP).
 * - The aggregator never scores candidates — it only merges retrieval results.
 * - Merging rule: when the same relativePath appears in multiple provider
 *   results, all CandidateSource entries are preserved on the single merged
 *   Candidate.  mergedConfidence = max(sources[*].confidence).
 */
export interface ICandidateAggregator {
    /**
     * Runs all providers, merges their candidate lists by relativePath,
     * removes duplicates, applies the maxCandidates cap, and returns
     * the final sorted list with pipeline statistics.
     */
    aggregate(request: CandidateRequest): AggregationResult;
}
