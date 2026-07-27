import { IndexedFile } from './IndexedFile';
import { IndexedSymbol, SymbolKind } from './IndexedSymbol';

/** The co-location of a symbol with its parent file. */
export interface SymbolLocation {
    readonly file:   IndexedFile;
    readonly symbol: IndexedSymbol;
}

/**
 * Immutable semantic index of the workspace.
 *
 * Constructed by WorkspaceIndexerService after all files have been parsed.
 * Provides a read-only search API consumed by higher-level engines
 * (Dependency Graph, Relevance Engine, Context Budget Optimizer, etc.).
 */
export class WorkspaceIndex {
    private readonly _files: ReadonlyMap<string, IndexedFile>;

    /** ISO timestamp of when the index was completed. */
    readonly builtAt:    string;
    /** Total duration of the indexing pass in milliseconds. */
    readonly elapsedMs:  number;
    /** Number of files that recorded an indexError during indexing. */
    readonly errorCount: number;

    constructor(files: IndexedFile[], builtAt: string, elapsedMs: number) {
        this._files    = new Map(files.map(f => [f.relativePath, f]));
        this.builtAt   = builtAt;
        this.elapsedMs = elapsedMs;
        this.errorCount = files.filter(f => f.indexError !== undefined).length;
    }

    // ── Search API ────────────────────────────────────────────────────────────

    /** Returns the indexed file at the given relative path, or undefined. */
    getFile(relativePath: string): IndexedFile | undefined {
        return this._files.get(relativePath);
    }

    /** Returns all indexed files. */
    getFiles(): IndexedFile[] {
        return Array.from(this._files.values());
    }

    /** Returns files whose extension matches (with or without leading dot). */
    findByExtension(ext: string): IndexedFile[] {
        const norm = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
        return this.getFiles().filter(f => f.extension.toLowerCase() === norm);
    }

    /** Returns all class symbol locations across all files. */
    findClasses(): SymbolLocation[] {
        return this.symbolsByKind('class');
    }

    /** Returns all interface symbol locations across all files. */
    findInterfaces(): SymbolLocation[] {
        return this.symbolsByKind('interface');
    }

    /** Returns function, arrow-function, and method symbol locations. */
    findFunctions(): SymbolLocation[] {
        return [
            ...this.symbolsByKind('function'),
            ...this.symbolsByKind('arrowFunction'),
            ...this.symbolsByKind('method'),
        ];
    }

    /**
     * Returns files that contain a symbol whose name includes the keyword,
     * or whose file name includes the keyword (case-insensitive).
     */
    searchByKeyword(keyword: string): IndexedFile[] {
        const lower = keyword.toLowerCase();
        return this.getFiles().filter(f =>
            f.fileName.toLowerCase().includes(lower) ||
            f.symbols.some(s => s.name.toLowerCase().includes(lower)),
        );
    }

    /** Returns files whose relative path includes the pattern (case-insensitive). */
    searchByPath(pattern: string): IndexedFile[] {
        const lower = pattern.toLowerCase();
        return this.getFiles().filter(f => f.relativePath.toLowerCase().includes(lower));
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private symbolsByKind(kind: SymbolKind): SymbolLocation[] {
        const result: SymbolLocation[] = [];
        for (const file of this._files.values()) {
            for (const symbol of file.symbols) {
                if (symbol.kind === kind) { result.push({ file, symbol }); }
            }
        }
        return result;
    }
}
