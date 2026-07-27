import { ScoredFile } from './ScoredFile';

/**
 * Output of a single context-build run.
 * Contains only data safe to serialise into the webview state.
 */
export interface ContextBuildResult {
    /** The original natural-language prompt. */
    prompt: string;
    /** Ordered list of files selected for the context, highest score first. */
    selectedFiles: ScoredFile[];
    /** Total number of workspace files evaluated (all passes combined). */
    totalFilesScanned: number;
    /** Sum of tokenCount across all selectedFiles. */
    totalTokens: number;
    /** ISO 8601 timestamp of when the build completed. */
    buildTimestamp: string;
}
