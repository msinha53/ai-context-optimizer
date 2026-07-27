import { IWorkspaceQueryService }       from '../../interfaces/query/IWorkspaceQueryService';
import { IWorkspaceIndexerService }      from '../../interfaces/indexing/IWorkspaceIndexerService';
import { IWorkspaceStatisticsService }   from '../../interfaces/indexing/IWorkspaceStatisticsService';
import { ILogger }                       from '../../models/ILogger';
import { WorkspaceIndex }                from '../../models/indexing/WorkspaceIndex';
import { IndexedFile }                   from '../../models/indexing/IndexedFile';
import { IndexedSymbol, SymbolKind }     from '../../models/indexing/IndexedSymbol';
import { WorkspaceStatistics }           from '../../models/indexing/WorkspaceStatistics';
import { WorkspaceSummary }              from '../../models/query/WorkspaceSummary';
import { WorkspaceSearchResult }         from '../../models/query/WorkspaceSearchResult';
import { WorkspaceFileSummary }          from '../../models/query/WorkspaceFileSummary';
import { WorkspaceLanguageSummary }      from '../../models/query/WorkspaceLanguageSummary';
import { WorkspaceSymbolSummary }        from '../../models/query/WorkspaceSymbolSummary';

/**
 * Read-only query service over the workspace semantic index.
 *
 * Acts as the single gateway between dashboard / AI modules and the
 * underlying WorkspaceIndexStorage.  No caller above this layer should
 * import WorkspaceIndexStorage or WorkspaceIndex directly.
 *
 * Design:
 * - Depends on IWorkspaceIndexerService to obtain the current WorkspaceIndex.
 * - Depends on IWorkspaceStatisticsService to compute aggregate statistics.
 * - Caches the last computed WorkspaceStatistics to avoid redundant passes
 *   over the file list when the index has not changed.
 * - Returns empty collections / zeroed summaries when no index is available.
 * - Catches and logs all unexpected errors; never propagates exceptions to callers.
 */
export class WorkspaceQueryService implements IWorkspaceQueryService {

    /** Single-entry cache: invalidated when the WorkspaceIndex reference changes. */
    private _statsCache: { index: WorkspaceIndex; stats: WorkspaceStatistics } | null = null;

    constructor(
        private readonly indexer:      IWorkspaceIndexerService,
        private readonly statsService: IWorkspaceStatisticsService,
        private readonly logger:       ILogger,
    ) {}

    // ── Availability ──────────────────────────────────────────────────────────

    isIndexAvailable(): boolean {
        return this.indexer.getIndex() !== null;
    }

    // ── Summary & statistics ──────────────────────────────────────────────────

    getWorkspaceSummary(): WorkspaceSummary {
        const index = this.indexer.getIndex();
        if (!index) { return this.emptySummary(); }
        try {
            const stats = this.computeStats(index);
            return {
                totalFiles:           stats.totalFiles,
                totalClasses:         stats.totalClasses,
                totalInterfaces:      stats.totalInterfaces,
                totalFunctions:       stats.totalFunctions,
                totalMethods:         stats.totalMethods,
                estimatedTotalTokens: stats.estimatedTotalTokens,
                byLanguage:           stats.byLanguage.map(l => ({
                    language:    l.language as string,
                    fileCount:   l.fileCount,
                    totalLines:  l.totalLines,
                    totalTokens: l.totalTokens,
                })),
                largestFile: stats.largestFile
                    ? this.fileSummaryFromPath(stats.largestFile.relativePath, index)
                    : null,
                averageFileSizeBytes: stats.averageFileSizeBytes,
                averageLines:         stats.averageLines,
                indexedAt:            index.builtAt,
                elapsedMs:            index.elapsedMs,
                isIndexAvailable:     true,
            };
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getWorkspaceSummary failed', err instanceof Error ? err : undefined);
            return this.emptySummary();
        }
    }

    getWorkspaceStatistics(): WorkspaceStatistics {
        const index = this.indexer.getIndex();
        if (!index) { return this.emptyStats(); }
        try {
            return this.computeStats(index);
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getWorkspaceStatistics failed', err instanceof Error ? err : undefined);
            return this.emptyStats();
        }
    }

    getLanguages(): WorkspaceLanguageSummary[] {
        const index = this.indexer.getIndex();
        if (!index) { return []; }
        try {
            return this.computeStats(index).byLanguage.map(l => ({
                language:    l.language as string,
                fileCount:   l.fileCount,
                totalLines:  l.totalLines,
                totalTokens: l.totalTokens,
            }));
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getLanguages failed', err instanceof Error ? err : undefined);
            return [];
        }
    }

    // ── File queries ──────────────────────────────────────────────────────────

    getFiles(): WorkspaceFileSummary[] {
        const index = this.indexer.getIndex();
        if (!index) { return []; }
        try {
            return index.getFiles().map(f => this.toFileSummary(f));
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getFiles failed', err instanceof Error ? err : undefined);
            return [];
        }
    }

    getFile(relativePath: string): WorkspaceFileSummary | undefined {
        const index = this.indexer.getIndex();
        if (!index) { return undefined; }
        const file = index.getFile(relativePath);
        return file ? this.toFileSummary(file) : undefined;
    }

    getFilesByExtension(extension: string): WorkspaceFileSummary[] {
        const index = this.indexer.getIndex();
        if (!index) { return []; }
        try {
            return index.findByExtension(extension).map(f => this.toFileSummary(f));
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getFilesByExtension failed', err instanceof Error ? err : undefined);
            return [];
        }
    }

    getLargestFiles(count: number): WorkspaceFileSummary[] {
        const index = this.indexer.getIndex();
        if (!index) { return []; }
        try {
            const safeCount = Math.max(1, count);
            return index.getFiles()
                .slice()
                .sort((a, b) => b.fileSizeBytes - a.fileSizeBytes)
                .slice(0, safeCount)
                .map(f => this.toFileSummary(f));
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getLargestFiles failed', err instanceof Error ? err : undefined);
            return [];
        }
    }

    getRecentlyModifiedFiles(count: number): WorkspaceFileSummary[] {
        const index = this.indexer.getIndex();
        if (!index) { return []; }
        try {
            const safeCount = Math.max(1, count);
            // ISO 8601 strings sort lexicographically; descending = b before a
            return index.getFiles()
                .slice()
                .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))
                .slice(0, safeCount)
                .map(f => this.toFileSummary(f));
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getRecentlyModifiedFiles failed', err instanceof Error ? err : undefined);
            return [];
        }
    }

    // ── Symbol queries ────────────────────────────────────────────────────────

    findClasses(keyword?: string): WorkspaceSymbolSummary[] {
        return this.findSymbolsByKinds(['class'], keyword);
    }

    findInterfaces(keyword?: string): WorkspaceSymbolSummary[] {
        return this.findSymbolsByKinds(['interface'], keyword);
    }

    findMethods(keyword?: string): WorkspaceSymbolSummary[] {
        return this.findSymbolsByKinds(['method'], keyword);
    }

    // ── Search ────────────────────────────────────────────────────────────────

    searchKeyword(keyword: string): WorkspaceSearchResult {
        const trimmed = keyword.trim();
        const index   = this.indexer.getIndex();
        if (!index || !trimmed) { return this.emptySearchResult(keyword); }

        try {
            const lower          = trimmed.toLowerCase();
            const matchedFiles   = new Map<string, IndexedFile>();
            const matchedSymbols: WorkspaceSymbolSummary[] = [];

            for (const file of index.getFiles()) {
                let fileHit = file.fileName.toLowerCase().includes(lower);

                for (const sym of file.symbols) {
                    if (sym.name.toLowerCase().includes(lower)) {
                        matchedSymbols.push(this.toSymbolSummary(file, sym));
                        fileHit = true;
                    }
                }

                if (fileHit) { matchedFiles.set(file.relativePath, file); }
            }

            const files = Array.from(matchedFiles.values()).map(f => this.toFileSummary(f));
            return {
                keyword:      trimmed,
                files,
                symbols:      matchedSymbols,
                totalMatches: files.length + matchedSymbols.length,
            };
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] searchKeyword failed', err instanceof Error ? err : undefined);
            return this.emptySearchResult(keyword);
        }
    }

    searchPath(path: string): WorkspaceSearchResult {
        const trimmed = path.trim();
        const index   = this.indexer.getIndex();
        if (!index || !trimmed) { return this.emptySearchResult(path); }

        try {
            const files = index.searchByPath(trimmed).map(f => this.toFileSummary(f));
            return {
                keyword:      trimmed,
                files,
                symbols:      [],
                totalMatches: files.length,
            };
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] searchPath failed', err instanceof Error ? err : undefined);
            return this.emptySearchResult(path);
        }
    }

    // ── Metrics ───────────────────────────────────────────────────────────────

    getEstimatedWorkspaceTokens(): number {
        const index = this.indexer.getIndex();
        if (!index) { return 0; }
        try {
            return index.getFiles().reduce((sum, f) => sum + f.estimatedTokenCount, 0);
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getEstimatedWorkspaceTokens failed', err instanceof Error ? err : undefined);
            return 0;
        }
    }

    getAllSymbols(): WorkspaceSymbolSummary[] {
        const index = this.indexer.getIndex();
        if (!index) { return []; }
        try {
            const result: WorkspaceSymbolSummary[] = [];
            for (const file of index.getFiles()) {
                for (const sym of file.symbols) {
                    result.push(this.toSymbolSummary(file, sym));
                }
            }
            return result;
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] getAllSymbols failed', err instanceof Error ? err : undefined);
            return [];
        }
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    /**
     * Returns cached statistics, recomputing only when the WorkspaceIndex
     * reference has changed (i.e. a new index was built).
     */
    private computeStats(index: WorkspaceIndex): WorkspaceStatistics {
        if (this._statsCache?.index === index) { return this._statsCache.stats; }
        const stats = this.statsService.compute(index);
        this._statsCache = { index, stats };
        return stats;
    }

    private findSymbolsByKinds(kinds: SymbolKind[], keyword?: string): WorkspaceSymbolSummary[] {
        const index = this.indexer.getIndex();
        if (!index) { return []; }
        try {
            const lower  = keyword?.toLowerCase();
            const result: WorkspaceSymbolSummary[] = [];
            for (const file of index.getFiles()) {
                for (const sym of file.symbols) {
                    if (!kinds.includes(sym.kind))                             { continue; }
                    if (lower && !sym.name.toLowerCase().includes(lower))     { continue; }
                    result.push(this.toSymbolSummary(file, sym));
                }
            }
            return result;
        } catch (err) {
            this.logger.error('[WorkspaceQueryService] findSymbolsByKinds failed', err instanceof Error ? err : undefined);
            return [];
        }
    }

    private toFileSummary(file: IndexedFile): WorkspaceFileSummary {
        return {
            fileName:            file.fileName,
            relativePath:        file.relativePath,
            extension:           file.extension,
            language:            file.language,
            fileSizeBytes:       file.fileSizeBytes,
            lineCount:           file.lineCount,
            estimatedTokenCount: file.estimatedTokenCount,
            symbolCount:         file.symbols.length,
            modifiedAt:          file.modifiedAt,
            indexError:          file.indexError,
        };
    }

    private toSymbolSummary(file: IndexedFile, symbol: IndexedSymbol): WorkspaceSymbolSummary {
        return {
            name:         symbol.name,
            kind:         symbol.kind,
            relativePath: file.relativePath,
            fileName:     file.fileName,
            line:         symbol.line,
        };
    }

    /** Looks up the file by path and converts it; falls back to a minimal stub. */
    private fileSummaryFromPath(relativePath: string, index: WorkspaceIndex): WorkspaceFileSummary {
        const file = index.getFile(relativePath);
        if (file) { return this.toFileSummary(file); }
        // Should not happen in practice, but guard defensively
        return {
            fileName:            relativePath.split('/').pop() ?? relativePath,
            relativePath,
            extension:           '',
            language:            'unknown',
            fileSizeBytes:       0,
            lineCount:           0,
            estimatedTokenCount: 0,
            symbolCount:         0,
            modifiedAt:          '',
        };
    }

    // ── Empty-object factories ────────────────────────────────────────────────

    private emptySummary(): WorkspaceSummary {
        return {
            totalFiles: 0, totalClasses: 0, totalInterfaces: 0,
            totalFunctions: 0, totalMethods: 0, estimatedTotalTokens: 0,
            byLanguage: [], largestFile: null,
            averageFileSizeBytes: 0, averageLines: 0,
            indexedAt: null, elapsedMs: 0, isIndexAvailable: false,
        };
    }

    private emptyStats(): WorkspaceStatistics {
        return {
            totalFiles: 0, byLanguage: [], totalClasses: 0, totalInterfaces: 0,
            totalFunctions: 0, totalMethods: 0, estimatedTotalTokens: 0,
            largestFile: null, largest10Files: [],
            averageFileSizeBytes: 0, averageLines: 0,
            generatedAt: new Date().toISOString(),
        };
    }

    private emptySearchResult(keyword: string): WorkspaceSearchResult {
        return { keyword, files: [], symbols: [], totalMatches: 0 };
    }
}
