import { DependencyNodeType } from '../dependency/DependencyType';

/**
 * Constrains which files providers are allowed to return.
 *
 * All fields are optional.  An empty CandidateFilter means "return everything".
 * Use `defaultCandidateFilter()` to get a sensible baseline.
 */
export interface CandidateFilter {
    /**
     * Restrict to files whose `language` field exactly matches one of these
     * values (e.g. `['typescript', 'csharp']`).
     */
    readonly languages?:              string[];
    /**
     * Restrict to files whose extension matches (with or without leading dot,
     * e.g. `['.ts', '.json']`).
     */
    readonly extensions?:             string[];
    /**
     * Restrict to files whose relativePath contains at least one of these
     * folder path fragments (case-insensitive).
     */
    readonly folderPaths?:            string[];
    /** Restrict to symbols belonging to one of these namespaces (name contains). */
    readonly namespaces?:             string[];
    /** Restrict dependency-graph traversal to specific node types. */
    readonly nodeTypes?:              DependencyNodeType[];
    /**
     * Maximum number of candidates each individual provider may return.
     * The aggregator may further cap results to CandidateRequest.maxCandidates.
     * Default: 50.
     */
    readonly maxResultsPerProvider?:  number;
}

export function defaultCandidateFilter(): CandidateFilter {
    return {
        maxResultsPerProvider: 50,
    };
}
