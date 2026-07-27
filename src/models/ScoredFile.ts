/** Reason a file was added to the context set. */
export type InclusionReason = 'direct' | 'dependency' | 'transitive';

/**
 * A workspace file enriched with relevance-scoring data.
 * Safe to serialise and send to the webview via postMessage.
 * Internal graph edges (dependencies/dependents) are intentionally excluded
 * to avoid leaking absolute paths and to keep the payload lean.
 */
export interface ScoredFile {
    relativePath: string;
    /** Retained for internal Map lookups; not rendered in the webview. */
    absolutePath: string;
    language: string;
    sizeInBytes: number;
    /** Estimated token count for the file's content. */
    tokenCount: number;
    /** Composite relevance score, 0–100. */
    relevanceScore: number;
    /** Human-readable explanation of each score contribution. */
    scoreReasons: string[];
    /** How this file entered the result set. */
    includedVia: InclusionReason;
}
