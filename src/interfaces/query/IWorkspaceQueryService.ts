import { WorkspaceSummary }        from '../../models/query/WorkspaceSummary';
import { WorkspaceSearchResult }   from '../../models/query/WorkspaceSearchResult';
import { WorkspaceFileSummary }    from '../../models/query/WorkspaceFileSummary';
import { WorkspaceLanguageSummary } from '../../models/query/WorkspaceLanguageSummary';
import { WorkspaceSymbolSummary }  from '../../models/query/WorkspaceSymbolSummary';
import { WorkspaceStatistics }     from '../../models/indexing/WorkspaceStatistics';

/**
 * Read-only abstraction layer over the workspace semantic index.
 *
 * Responsibilities:
 * - Provide a stable query API to the dashboard, AI modules, and future engines.
 * - Project internal IndexedFile / IndexedSymbol types into public query models.
 * - Return empty collections (never null) when no index is available.
 * - Log and swallow unexpected errors so callers never crash.
 *
 * Constraints:
 * - MUST NOT perform file-system access.
 * - MUST NOT trigger indexing or file parsing.
 * - MUST NOT mutate WorkspaceIndexStorage.
 */
export interface IWorkspaceQueryService {

    // ── Availability ──────────────────────────────────────────────────────────

    /** Returns true when an index has been built and is ready to query. */
    isIndexAvailable(): boolean;

    // ── Summary & statistics ──────────────────────────────────────────────────

    /**
     * Returns a high-level summary of the current index.
     * Returns an empty/zeroed summary with `isIndexAvailable: false` when no
     * index has been built yet.
     */
    getWorkspaceSummary(): WorkspaceSummary;

    /**
     * Returns full workspace statistics computed from the current index.
     * Returns an empty statistics object when no index is available.
     */
    getWorkspaceStatistics(): WorkspaceStatistics;

    /**
     * Returns one entry per indexed language, sorted by file count descending.
     * Returns an empty array when no index is available.
     */
    getLanguages(): WorkspaceLanguageSummary[];

    // ── File queries ──────────────────────────────────────────────────────────

    /**
     * Returns lightweight summaries for all indexed files.
     * Returns an empty array when no index is available.
     */
    getFiles(): WorkspaceFileSummary[];

    /**
     * Returns the file at the given relative path, or undefined if not indexed
     * or no index is available.
     */
    getFile(relativePath: string): WorkspaceFileSummary | undefined;

    /**
     * Returns all files whose extension matches (with or without leading dot).
     * Returns an empty array when no index is available.
     */
    getFilesByExtension(extension: string): WorkspaceFileSummary[];

    /**
     * Returns the N largest files by byte size, descending.
     * Clamps `count` to at least 1.
     */
    getLargestFiles(count: number): WorkspaceFileSummary[];

    /**
     * Returns the N most recently modified files, descending by modifiedAt.
     * Clamps `count` to at least 1.
     */
    getRecentlyModifiedFiles(count: number): WorkspaceFileSummary[];

    // ── Symbol queries ────────────────────────────────────────────────────────

    /**
     * Returns class symbols across all files.
     * If `keyword` is provided, only symbols whose name contains the keyword
     * (case-insensitive partial match) are returned.
     */
    findClasses(keyword?: string): WorkspaceSymbolSummary[];

    /**
     * Returns interface symbols across all files.
     * Supports optional case-insensitive partial keyword filtering.
     */
    findInterfaces(keyword?: string): WorkspaceSymbolSummary[];

    /**
     * Returns method symbols across all files.
     * Supports optional case-insensitive partial keyword filtering.
     */
    findMethods(keyword?: string): WorkspaceSymbolSummary[];

    // ── Search ────────────────────────────────────────────────────────────────

    /**
     * Full-text search: returns files whose name or symbols contain the keyword,
     * along with the individual matching symbols.
     * Case-insensitive partial match.
     */
    searchKeyword(keyword: string): WorkspaceSearchResult;

    /**
     * Returns files whose relative path contains the given pattern.
     * Case-insensitive partial match.
     */
    searchPath(path: string): WorkspaceSearchResult;

    // ── Metrics ───────────────────────────────────────────────────────────────

    /** Returns the sum of estimated token counts across all indexed files. */
    getEstimatedWorkspaceTokens(): number;

    /**
     * Returns every symbol from every indexed file in a single flat collection.
     * Includes all symbol kinds: class, interface, method, import, using, heading, etc.
     * Consumed primarily by higher-level engines (e.g. DependencyGraphBuilderService).
     * Returns an empty array when no index is available.
     */
    getAllSymbols(): WorkspaceSymbolSummary[];
}
