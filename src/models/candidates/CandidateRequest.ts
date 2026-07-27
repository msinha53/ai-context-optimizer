import { WorkspaceSummary }  from '../query/WorkspaceSummary';
import { CandidateFilter, defaultCandidateFilter } from './CandidateFilter';

/**
 * Input contract for ICandidateAggregator.aggregate() and
 * ICandidateProvider.retrieve().
 *
 * Keywords are extracted from the prompt by the caller (e.g. using
 * IRelevanceScorerService.extractKeywords) before building the request.
 * Providers MUST use these pre-extracted keywords — they must never
 * re-parse the raw prompt internally.
 */
export interface CandidateRequest {
    /** The raw user prompt (kept for cache keying and logging). */
    readonly prompt:           string;
    /**
     * Stop-word-filtered, camelCase-expanded tokens derived from the prompt.
     * Pre-computed by the orchestrating layer to avoid duplicate extraction
     * work inside individual providers.
     */
    readonly keywords:         string[];
    /** Workspace summary snapshot at the time the request was created. */
    readonly workspaceSummary: WorkspaceSummary;
    /** Scope and size constraints applied by every provider. */
    readonly filters:          CandidateFilter;
    /**
     * Total merged-candidate cap applied by CandidateAggregator after
     * deduplication.  Default: 100.
     */
    readonly maxCandidates:    number;
    /** ISO 8601 timestamp of the current semantic index build (for caching). */
    readonly indexVersion:     string | null;
    /** ISO 8601 timestamp of the current dependency graph build (for caching). */
    readonly graphVersion:     string | null;
}

export function defaultCandidateRequest(
    prompt:           string,
    keywords:         string[],
    workspaceSummary: WorkspaceSummary,
    indexVersion:     string | null,
    graphVersion:     string | null,
): CandidateRequest {
    return {
        prompt,
        keywords,
        workspaceSummary,
        filters:       defaultCandidateFilter(),
        maxCandidates: 100,
        indexVersion,
        graphVersion,
    };
}
