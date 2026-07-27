/**
 * Per-language aggregation returned by the query layer.
 *
 * Mirrors the shape of the indexing-layer's WorkspaceLanguageSummary but
 * uses `string` for `language` to decouple the query API from the indexing
 * implementation.
 */
export interface WorkspaceLanguageSummary {
    readonly language:    string;
    readonly fileCount:   number;
    readonly totalLines:  number;
    readonly totalTokens: number;
}
