import * as vscode from 'vscode';
import * as path   from 'path';

import { IWorkspaceIndexerService }        from '../../interfaces/indexing/IWorkspaceIndexerService';
import { ILogger }                          from '../../models/ILogger';
import { WorkspaceIndex }                  from '../../models/indexing/WorkspaceIndex';
import { IndexedFile, SupportedLanguage }  from '../../models/indexing/IndexedFile';
import { IndexedSymbol }                   from '../../models/indexing/IndexedSymbol';
import { WorkspaceIndexStorage }           from './WorkspaceIndexStorage';
import { IFileParser }                     from './parsers/IFileParser';
import { CSharpParser }                    from './parsers/CSharpParser';
import { TypeScriptParser }                from './parsers/TypeScriptParser';
import { JsonParser }                      from './parsers/JsonParser';
import { MarkdownParser }                  from './parsers/MarkdownParser';
import { YamlParser }                      from './parsers/YamlParser';
import {
    SUPPORTED_GLOB,
    INDEXER_EXCLUDE_GLOB,
    EXCLUDED_FILENAMES,
    EXCLUDED_FILE_RE,
    EXCLUDED_DIR_NAMES,
    isInsideAnyRoot,
} from '../../utils/WorkspaceExclusions';

// ── Module-level constants ────────────────────────────────────────────────────
// Exclusion constants are centralised in WorkspaceExclusions.ts.
// EXCLUDED_DIR_SEGMENTS is an alias for readability within this file.
const EXCLUDED_DIR_SEGMENTS = EXCLUDED_DIR_NAMES;

/** Result returned by the internal discoverFiles() method. */
interface DiscoverResult {
    uris:                 vscode.Uri[];
    skippedExcludedDirs:  number;
    skippedExcludedFiles: number;
    skippedOutside:       number;
}

const EXT_TO_LANGUAGE: Readonly<Record<string, SupportedLanguage>> = {
    '.cs':   'csharp',
    '.ts':   'typescript',
    '.js':   'javascript',
    '.json': 'json',
    '.md':   'markdown',
    '.yml':  'yaml',
    '.yaml': 'yaml',
};

function buildDefaultParsers(): ReadonlyMap<string, IFileParser> {
    const ts = new TypeScriptParser();  // shared between .ts and .js
    return new Map<string, IFileParser>([
        ['.cs',   new CSharpParser()],
        ['.ts',   ts],
        ['.js',   ts],
        ['.json', new JsonParser()],
        ['.md',   new MarkdownParser()],
        ['.yml',  new YamlParser()],
        ['.yaml', new YamlParser()],
    ]);
}

// ── Service ───────────────────────────────────────────────────────────────────

/**
 * Discovers all supported files in the workspace, parses each file using
 * the appropriate language parser, and constructs an immutable WorkspaceIndex.
 *
 * File-level errors are logged and skipped — indexing always completes.
 * The service is designed for future incremental indexing via WorkspaceIndexStorage.
 */
export class WorkspaceIndexerService implements IWorkspaceIndexerService {
    private _index:   WorkspaceIndex | null = null;
    private _running  = false;

    private readonly _handlers: Array<(index: WorkspaceIndex) => void> = [];
    private readonly _parsers:  ReadonlyMap<string, IFileParser>;

    constructor(
        private readonly storage: WorkspaceIndexStorage,
        private readonly logger:  ILogger,
        /** Override the default parsers (useful for testing). */
        parsers?: ReadonlyMap<string, IFileParser>,
    ) {
        this._parsers = parsers ?? buildDefaultParsers();
    }

    // ── IWorkspaceIndexerService ──────────────────────────────────────────────

    getIndex(): WorkspaceIndex | null {
        return this._index;
    }

    isIndexing(): boolean {
        return this._running;
    }

    onIndexReady(handler: (index: WorkspaceIndex) => void): void {
        this._handlers.push(handler);
    }

    async buildIndex(): Promise<WorkspaceIndex> {
        if (this._running)         { return this._index ?? this.rebuildIndex(); }
        if (this._index !== null)  { return this._index; }
        return this.rebuildIndex();
    }

    async rebuildIndex(): Promise<WorkspaceIndex> {
        this._running = true;
        this.logger.info('[WorkspaceIndexer] Index started');
        const t0 = Date.now();

        try {
            this.storage.clear();
            const { uris, skippedExcludedDirs, skippedExcludedFiles, skippedOutside } = await this.discoverFiles();
            this.logger.info(
                `[WorkspaceIndexer] Discovery complete — ` +
                `${uris.length} to index, ` +
                `${skippedExcludedDirs} excluded folders, ` +
                `${skippedExcludedFiles} excluded files, ` +
                `${skippedOutside} outside workspace`,
            );

            let errorCount = 0;
            for (const uri of uris) {
                try {
                    const file = await this.indexFile(uri);
                    if (file.indexError) { errorCount++; }
                    this.storage.upsert(file);
                } catch (err) {
                    errorCount++;
                    this.logger.error(
                        `[WorkspaceIndexer] Unhandled error indexing ${uri.fsPath}: ${String(err)}`,
                        err instanceof Error ? err : undefined,
                    );
                }
            }

            const elapsedMs = Date.now() - t0;
            const index     = new WorkspaceIndex(this.storage.getAll(), new Date().toISOString(), elapsedMs);
            this._index     = index;

            this.logger.info(
                `[WorkspaceIndexer] Index complete — ` +
                `Indexed: ${uris.length} files, ` +
                `Skipped: ${skippedExcludedDirs} excluded folders / ` +
                `${skippedExcludedFiles} excluded files / ` +
                `${skippedOutside} outside workspace, ` +
                `${errorCount} error(s), ${elapsedMs}ms`,
            );

            for (const h of this._handlers) {
                try { h(index); } catch { /* handler errors must not abort the indexer */ }
            }

            return index;
        } finally {
            this._running = false;
        }
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private async discoverFiles(): Promise<DiscoverResult> {
        // Build workspace root paths (each ends with a path separator so prefix
        // matching cannot accidentally match a sibling folder with a longer name).
        const workspaceRoots: string[] = (vscode.workspace.workspaceFolders ?? []).map(f => {
            const p = path.normalize(f.uri.fsPath);
            return p.endsWith(path.sep) ? p : p + path.sep;
        });

        const rawUris = await vscode.workspace.findFiles(SUPPORTED_GLOB, INDEXER_EXCLUDE_GLOB);

        const uris: vscode.Uri[] = [];
        let skippedOutside       = 0;
        let skippedExcludedDirs  = 0;
        let skippedExcludedFiles = 0;

        for (const u of rawUris) {
            const fsPath   = u.fsPath;
            const base     = path.basename(fsPath);
            const segments = fsPath.split(/[\\/]/);

            // ── 1. Workspace boundary ─────────────────────────────────────────
            if (workspaceRoots.length > 0 && !isInsideAnyRoot(fsPath, workspaceRoots)) {
                skippedOutside++;
                continue;
            }

            // ── 2. Excluded directory segments ───────────────────────────────
            if (segments.some(seg => EXCLUDED_DIR_SEGMENTS.has(seg))) {
                skippedExcludedDirs++;
                continue;
            }

            // ── 3. Excluded filenames / extensions ───────────────────────────
            if (EXCLUDED_FILENAMES.has(base) || EXCLUDED_FILE_RE.test(base)) {
                skippedExcludedFiles++;
                continue;
            }

            uris.push(u);
        }

        return { uris, skippedExcludedDirs, skippedExcludedFiles, skippedOutside };
    }

    private async indexFile(uri: vscode.Uri): Promise<IndexedFile> {
        const ext      = path.extname(uri.fsPath).toLowerCase();
        const language = EXT_TO_LANGUAGE[ext] ?? 'unknown';
        const relPath  = vscode.workspace.asRelativePath(uri, false);

        let content = '';
        let stat: vscode.FileStat;

        try {
            const raw = await vscode.workspace.fs.readFile(uri);
            content   = Buffer.from(raw).toString('utf8');
            stat      = await vscode.workspace.fs.stat(uri);
        } catch (err) {
            this.logger.error(
                `[WorkspaceIndexer] Cannot read ${relPath}: ${String(err)}`,
                err instanceof Error ? err : undefined,
            );
            return this.makeErrorFile(uri, relPath, ext, language, String(err));
        }

        let symbols: IndexedSymbol[] = [];
        const parser = this._parsers.get(ext);
        if (parser) {
            try {
                symbols = parser.parse(content);
            } catch (err) {
                this.logger.error(
                    `[WorkspaceIndexer] Parse error in ${relPath}: ${String(err)}`,
                    err instanceof Error ? err : undefined,
                );
            }
        }

        const now = new Date().toISOString();
        return {
            fileName:            path.basename(uri.fsPath),
            relativePath:        relPath,
            absolutePath:        uri.fsPath,
            extension:           ext,
            language,
            fileSizeBytes:       stat.size,
            createdAt:           stat.ctime ? new Date(stat.ctime).toISOString() : now,
            modifiedAt:          stat.mtime ? new Date(stat.mtime).toISOString() : now,
            lineCount:           content.split('\n').length,
            charCount:           content.length,
            estimatedTokenCount: Math.ceil(content.length / 4),
            symbols,
            indexedAt:           now,
        };
    }

    private makeErrorFile(
        uri: vscode.Uri, relPath: string,
        ext: string, language: SupportedLanguage, error: string,
    ): IndexedFile {
        const now = new Date().toISOString();
        return {
            fileName:            path.basename(uri.fsPath),
            relativePath:        relPath,
            absolutePath:        uri.fsPath,
            extension:           ext,
            language,
            fileSizeBytes:       0,
            createdAt:           now,
            modifiedAt:          now,
            lineCount:           0,
            charCount:           0,
            estimatedTokenCount: 0,
            symbols:             [],
            indexedAt:           now,
            indexError:          error,
        };
    }
}
