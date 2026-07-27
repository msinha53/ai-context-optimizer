/**
 * Lightweight per-file record — absolutePath excluded for webview safety.
 * Sent to the webview and serialisable via postMessage.
 */
export interface WorkspaceFileSummary {
    relativePath: string;
    language: string;
    sizeInBytes: number;
    tokenCount: number;
    lineCount: number;
}

/**
 * Full per-file record kept in extension memory.
 * absolutePath is available for the future AI Context Builder.
 */
export interface WorkspaceFileInfo extends WorkspaceFileSummary {
    absolutePath: string;
}

/**
 * Full workspace analysis result — kept in extension memory only.
 * allFiles is the primary data source for the future AI Context Builder.
 */
export interface WorkspaceAnalysisResult {
    workspaceName: string;
    workspacePath: string;
    totalFiles: number;
    totalFolders: number;
    totalTokens: number;
    totalSizeInBytes: number;
    totalLines: number;
    /** File counts per language. */
    filesByLanguage: Record<string, number>;
    /** Token counts per language — used by AI Context Builder for budget planning. */
    tokensByLanguage: Record<string, number>;
    /** Top 10 files by byte size. */
    largestFiles: WorkspaceFileInfo[];
    /** Top 10 files by token count — highest context cost. */
    mostTokenFiles: WorkspaceFileInfo[];
    /** All scanned files with full metadata. Reserved for AI Context Builder. */
    allFiles: WorkspaceFileInfo[];
    analysisTimestamp: string;
}

/**
 * Lean projection of WorkspaceAnalysisResult.
 * Safe to serialise and send via webview postMessage.
 * absolutePath is intentionally absent.
 */
export interface WorkspaceAnalysisSummary {
    workspaceName: string;
    totalFiles: number;
    totalFolders: number;
    totalTokens: number;
    totalSizeInBytes: number;
    totalLines: number;
    filesByLanguage: Record<string, number>;
    largestFiles: WorkspaceFileSummary[];
    analysisTimestamp: string;
}
