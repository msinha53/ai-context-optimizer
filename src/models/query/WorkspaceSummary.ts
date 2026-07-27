import { WorkspaceLanguageSummary } from './WorkspaceLanguageSummary';
import { WorkspaceFileSummary }     from './WorkspaceFileSummary';

/**
 * High-level summary of the current workspace semantic index.
 * Returned by IWorkspaceQueryService.getWorkspaceSummary().
 */
export interface WorkspaceSummary {
    readonly totalFiles:           number;
    readonly totalClasses:         number;
    readonly totalInterfaces:      number;
    readonly totalFunctions:       number;
    readonly totalMethods:         number;
    readonly estimatedTotalTokens: number;
    /** Languages present in the workspace, sorted by file count descending. */
    readonly byLanguage:           WorkspaceLanguageSummary[];
    readonly largestFile:          WorkspaceFileSummary | null;
    readonly averageFileSizeBytes: number;
    readonly averageLines:         number;
    /** ISO 8601 timestamp when the index was built, or null if not yet available. */
    readonly indexedAt:            string | null;
    /** Time taken to build the index in milliseconds. */
    readonly elapsedMs:            number;
    /** False when no index has been built yet this session. */
    readonly isIndexAvailable:     boolean;
}
