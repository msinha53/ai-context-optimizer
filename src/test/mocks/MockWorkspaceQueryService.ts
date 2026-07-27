import { IWorkspaceQueryService }   from '../../interfaces/query/IWorkspaceQueryService';
import { WorkspaceSummary }         from '../../models/query/WorkspaceSummary';
import { WorkspaceFileSummary }     from '../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary }   from '../../models/query/WorkspaceSymbolSummary';
import { WorkspaceLanguageSummary } from '../../models/query/WorkspaceLanguageSummary';
import { WorkspaceSearchResult }    from '../../models/query/WorkspaceSearchResult';
import { WorkspaceStatistics }      from '../../models/indexing/WorkspaceStatistics';

/**
 * Stub IWorkspaceQueryService backed by in-memory arrays.
 * Construct with the file/symbol data you want the test to see.
 */
export class MockWorkspaceQueryService implements IWorkspaceQueryService {

    constructor(
        private readonly _files:   WorkspaceFileSummary[] = [],
        private readonly _symbols: WorkspaceSymbolSummary[] = [],
    ) {}

    isIndexAvailable(): boolean { return this._files.length > 0; }

    getWorkspaceSummary(): WorkspaceSummary {
        const classes    = this._symbols.filter(s => s.kind === 'class').length;
        const interfaces = this._symbols.filter(s => s.kind === 'interface').length;
        const functions  = this._symbols.filter(s => s.kind === 'function' || s.kind === 'arrowFunction').length;
        const methods    = this._symbols.filter(s => s.kind === 'method').length;
        return {
            totalFiles:           this._files.length,
            totalClasses:         classes,
            totalInterfaces:      interfaces,
            totalFunctions:       functions,
            totalMethods:         methods,
            estimatedTotalTokens: this._files.reduce((s, f) => s + f.estimatedTokenCount, 0),
            byLanguage:           [],
            largestFile:          null,
            averageFileSizeBytes: 0,
            averageLines:         0,
            indexedAt:            '2024-01-01T00:00:00.000Z',
            elapsedMs:            5,
            isIndexAvailable:     this._files.length > 0,
        };
    }

    getWorkspaceStatistics(): WorkspaceStatistics {
        return {
            totalFiles:           this._files.length,
            totalClasses:         this._symbols.filter(s => s.kind === 'class').length,
            totalInterfaces:      this._symbols.filter(s => s.kind === 'interface').length,
            totalMethods:         this._symbols.filter(s => s.kind === 'method').length,
            totalFunctions:       this._symbols.filter(s => s.kind === 'function' || s.kind === 'arrowFunction').length,
            estimatedTotalTokens: this._files.reduce((s, f) => s + f.estimatedTokenCount, 0),
            largestFile:          null,
            largest10Files:       [],
            averageFileSizeBytes: 0,
            averageLines:         0,
            byLanguage:           [],
            generatedAt:          new Date().toISOString(),
        };
    }

    getLanguages(): WorkspaceLanguageSummary[] { return []; }

    getFiles(): WorkspaceFileSummary[] { return this._files; }

    getFile(relativePath: string): WorkspaceFileSummary | undefined {
        return this._files.find(f => f.relativePath === relativePath);
    }

    getFilesByExtension(ext: string): WorkspaceFileSummary[] {
        const e = ext.startsWith('.') ? ext : '.' + ext;
        return this._files.filter(f => f.extension === e);
    }

    getLargestFiles(count: number): WorkspaceFileSummary[] {
        return [...this._files].sort((a, b) => b.fileSizeBytes - a.fileSizeBytes).slice(0, Math.max(1, count));
    }

    getRecentlyModifiedFiles(count: number): WorkspaceFileSummary[] {
        return [...this._files].sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt)).slice(0, Math.max(1, count));
    }

    findClasses(keyword?: string): WorkspaceSymbolSummary[] {
        return this._symbols.filter(s => s.kind === 'class' &&
            (!keyword || s.name.toLowerCase().includes(keyword.toLowerCase())));
    }

    findInterfaces(keyword?: string): WorkspaceSymbolSummary[] {
        return this._symbols.filter(s => s.kind === 'interface' &&
            (!keyword || s.name.toLowerCase().includes(keyword.toLowerCase())));
    }

    findMethods(keyword?: string): WorkspaceSymbolSummary[] {
        return this._symbols.filter(s => s.kind === 'method' &&
            (!keyword || s.name.toLowerCase().includes(keyword.toLowerCase())));
    }

    searchKeyword(keyword: string): WorkspaceSearchResult {
        const kw = keyword.toLowerCase();
        const files = this._files.filter(f =>
            f.fileName.toLowerCase().includes(kw) ||
            this._symbols.some(s => s.relativePath === f.relativePath && s.name.toLowerCase().includes(kw))
        );
        return {
            keyword,
            files,
            symbols: this._symbols.filter(s => s.name.toLowerCase().includes(kw)),
            totalMatches: files.length,
        };
    }

    searchPath(pattern: string): WorkspaceSearchResult {
        const kw = pattern.toLowerCase();
        const files = this._files.filter(f => f.relativePath.toLowerCase().includes(kw));
        return { keyword: pattern, files, symbols: [], totalMatches: files.length };
    }

    getEstimatedWorkspaceTokens(): number {
        return this._files.reduce((s, f) => s + f.estimatedTokenCount, 0);
    }

    getAllSymbols(): WorkspaceSymbolSummary[] { return this._symbols; }
}
