import { WorkspaceFileSummary } from '../query/WorkspaceFileSummary';

/**
 * A file that is being evaluated for relevance.
 *
 * Intentionally minimal — all enriched context lives in RelevanceContext.
 * Keeping the candidate lightweight allows future non-file candidates
 * (e.g. symbols, snippets) to be introduced by extending this interface.
 */
export interface RelevanceCandidate {
    readonly file: WorkspaceFileSummary;
}
