import { WorkspaceFileSummary }   from './WorkspaceFileSummary';
import { WorkspaceSymbolSummary } from './WorkspaceSymbolSummary';

/**
 * The result of a keyword or path search across the workspace index.
 * Returned by IWorkspaceQueryService.searchKeyword() and searchPath().
 */
export interface WorkspaceSearchResult {
    /** The original search term supplied by the caller. */
    readonly keyword:      string;
    /** Files that matched — either by file name or by a contained symbol. */
    readonly files:        WorkspaceFileSummary[];
    /** Individual symbols whose names matched (keyword search only). */
    readonly symbols:      WorkspaceSymbolSummary[];
    /** files.length + symbols.length — a quick "are there any results?" check. */
    readonly totalMatches: number;
}
