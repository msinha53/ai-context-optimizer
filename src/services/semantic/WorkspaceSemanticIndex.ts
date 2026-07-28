import * as path from 'path';
import { IWorkspaceQueryService } from '../../interfaces/query/IWorkspaceQueryService';
import { WorkspaceFileSummary } from '../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary } from '../../models/query/WorkspaceSymbolSummary';

export type SemanticLayer = 'frontend' | 'backend' | 'shared';

export interface WorkspaceSemanticFile {
    readonly file: WorkspaceFileSummary;
    readonly allTokens: Set<string>;
    readonly fileNameTokens: Set<string>;
    readonly folderTokens: Set<string>;
    readonly namespaceTokens: Set<string>;
    readonly classTokens: Set<string>;
    readonly methodTokens: Set<string>;
    readonly symbolTokens: Set<string>;
    readonly isConfiguration: boolean;
    readonly layer: SemanticLayer;
}

/**
 * Builds and caches a tokenized semantic projection of the current workspace index.
 */
export class WorkspaceSemanticIndex {
    private _cachedVersion: string | null = null;
    private _files: WorkspaceSemanticFile[] = [];

    constructor(private readonly _queryService: IWorkspaceQueryService) {}

    getFiles(indexVersion: string | null, frontendHints: string[], backendHints: string[]): WorkspaceSemanticFile[] {
        if (this._cachedVersion === indexVersion && this._files.length > 0) {
            return this._files;
        }

        const files = this._queryService.getFiles();
        const symbols = this._queryService.getAllSymbols();

        const symByPath = new Map<string, WorkspaceSymbolSummary[]>();
        for (const s of symbols) {
            const arr = symByPath.get(s.relativePath) ?? [];
            arr.push(s);
            symByPath.set(s.relativePath, arr);
        }

        this._files = files.map(f => this.buildSemanticFile(f, symByPath.get(f.relativePath) ?? [], frontendHints, backendHints));
        this._cachedVersion = indexVersion;
        return this._files;
    }

    private buildSemanticFile(
        file: WorkspaceFileSummary,
        symbols: WorkspaceSymbolSummary[],
        frontendHints: string[],
        backendHints: string[],
    ): WorkspaceSemanticFile {
        const fileNameTokens = tokenize(path.basename(file.fileName, path.extname(file.fileName)));
        const folderPath = path.dirname(file.relativePath).replace(/\\/g, '/').toLowerCase();
        const folderTokens = tokenize(folderPath.replace(/\//g, ' '));

        const namespaceTokens = new Set<string>();
        const classTokens = new Set<string>();
        const methodTokens = new Set<string>();
        const symbolTokens = new Set<string>();

        for (const sym of symbols) {
            for (const token of tokenize(sym.name)) {
                symbolTokens.add(token);
                if (sym.kind === 'class' || sym.kind === 'interface') {
                    classTokens.add(token);
                }
                if (sym.kind === 'namespace' || sym.kind === 'module') {
                    namespaceTokens.add(token);
                }
                if (sym.kind === 'method' || sym.kind === 'function' || sym.kind === 'arrowFunction') {
                    methodTokens.add(token);
                }
            }
        }

        const allTokens = new Set<string>();
        for (const s of [fileNameTokens, folderTokens, namespaceTokens, classTokens, methodTokens, symbolTokens]) {
            for (const t of s) { allTokens.add(t); }
        }

        const isConfiguration = file.extension === '.json' || file.extension === '.yaml' || file.extension === '.yml' ||
            file.extension === '.toml' || file.extension === '.ini' || file.extension === '.env' ||
            fileNameTokens.has('config') || fileNameTokens.has('settings');

        return {
            file,
            allTokens,
            fileNameTokens,
            folderTokens,
            namespaceTokens,
            classTokens,
            methodTokens,
            symbolTokens,
            isConfiguration,
            layer: detectLayer(file.relativePath, file.fileName, frontendHints, backendHints),
        };
    }
}

function detectLayer(relativePath: string, fileName: string, frontendHints: string[], backendHints: string[]): SemanticLayer {
    const p = relativePath.toLowerCase().replace(/\\/g, '/');
    const stem = fileName.toLowerCase();

    if (frontendHints.some(h => p.includes(h) || stem.includes(h))) {
        return 'frontend';
    }
    if (backendHints.some(h => p.includes(h) || stem.includes(h))) {
        return 'backend';
    }
    return 'shared';
}

function tokenize(text: string): Set<string> {
    const expanded = text
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .toLowerCase();

    return new Set(expanded
        .split(/[^a-z0-9]+/)
        .map(t => t.trim())
        .filter(t => t.length > 1));
}
