/**
 * Raw file data used internally during context-building analysis.
 * Never sent to the webview — use ScoredFile for the output model.
 */
export interface FileContent {
    relativePath: string;
    absolutePath: string;
    language: string;
    sizeInBytes: number;
    /** UTF-8 decoded text. Empty string when file was skipped (binary / oversized). */
    content: string;
}
