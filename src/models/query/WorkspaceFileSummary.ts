/**
 * Lightweight projection of an indexed file, suitable for consumption
 * by dashboard components, AI modules, and search result renderers.
 *
 * Uses `string` for `language` to keep the query layer independent
 * from the indexing-layer's SupportedLanguage union type.
 */
export interface WorkspaceFileSummary {
    readonly fileName:            string;
    readonly relativePath:        string;
    readonly extension:           string;
    /** Language identifier (e.g. "typescript", "csharp", "json"). */
    readonly language:            string;
    readonly fileSizeBytes:       number;
    readonly lineCount:           number;
    readonly estimatedTokenCount: number;
    /** Total number of symbols (classes, methods, headings, etc.) extracted. */
    readonly symbolCount:         number;
    readonly modifiedAt:          string;   // ISO 8601
    /** Populated when the file could not be read or parsed during indexing. */
    readonly indexError?:         string;
}
