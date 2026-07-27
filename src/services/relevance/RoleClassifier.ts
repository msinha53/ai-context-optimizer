import * as path from 'path';
import { FileRole }              from '../../models/relevance/FileRole';
import { DependencyGraph }       from '../../models/dependency/DependencyGraph';
import { DependencyNodeType }    from '../../models/dependency/DependencyType';
import { WorkspaceSymbolSummary } from '../../models/query/WorkspaceSymbolSummary';

// ── Path fragment patterns ────────────────────────────────────────────────────

/** Folder segments that indicate interface files. */
const INTERFACE_FOLDERS = new Set(['interfaces', 'contracts', 'abstractions', 'abstracts']);
/** Folder segments that indicate model/entity files. */
const MODEL_FOLDERS     = new Set(['models', 'entities', 'domain', 'types']);
/** Folder segments that indicate DTO files. */
const DTO_FOLDERS       = new Set(['dtos', 'dto', 'transfer', 'payloads', 'requests', 'responses']);
/** Folder segments that indicate storage/repository files. */
const STORAGE_FOLDERS   = new Set(['storage', 'repositories', 'repository', 'stores', 'persistence', 'data', 'db', 'database']);
/** Folder segments that indicate utility/helper files. */
const UTILITY_FOLDERS   = new Set(['utils', 'utilities', 'helpers', 'shared', 'common', 'tools', 'support']);
/** Folder segments that indicate test files. */
const TEST_FOLDERS      = new Set(['test', 'tests', 'spec', 'specs', '__tests__']);
/** Folder segments that indicate config files. */
const CONFIG_FOLDERS    = new Set(['config', 'configuration', 'settings', 'options']);

// ── File-stem suffix patterns (lower-case, checked with endsWith) ─────────────

const INTERFACE_STEMS     = ['service', 'repository', 'provider', 'factory', 'client', 'handler', 'strategy'];
const STORAGE_STEMS       = ['storage', 'repository', 'store', 'cache', 'persistence', 'database', 'db'];
const MODEL_STEMS         = ['model', 'entity', 'index', 'file', 'result', 'summary', 'statistics', 'stat'];
const DTO_STEMS           = ['dto', 'request', 'response', 'payload', 'transfer', 'view', 'vm', 'resource'];
const UTILITY_STEMS       = ['util', 'utils', 'helper', 'helpers', 'constant', 'constants', 'formatter', 'parser', 'factory', 'builder'];
const CONFIG_STEMS        = ['config', 'configuration', 'settings', 'options', 'constants'];

/**
 * Heuristic classifier for the structural role of a file in the workspace.
 *
 * Classification priority (first matching rule wins):
 *  1. Graph-level: Interface/Extends edge from the primary entity.
 *  2. Name convention: IFoo → Interface.
 *  3. Folder convention: models/ → Model, interfaces/ → Interface, etc.
 *  4. Stem suffix: FooStorage → Storage, FooModel → Model, etc.
 *  5. Extension: .json / .yaml / .xml → Configuration.
 *  6. Test patterns.
 *  7. Default: Dependency.
 *
 * Pure static class — no state, no injected dependencies.
 */
export class RoleClassifier {

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Classifies a single file.
     *
     * @param relativePath   Workspace-relative file path.
     * @param symbols        All symbols extracted from this file by the indexer.
     * @param graph          The dependency graph (may be null when not built).
     * @param primaryPath    Workspace-relative path of the primary entity file.
     *                       Used to check Implements/Extends edges.
     * @param isTarget       True when this file IS the primary entity.
     */
    static classify(
        relativePath: string,
        symbols:      WorkspaceSymbolSummary[],
        graph:        DependencyGraph | null,
        primaryPath:  string | null,
        isTarget:     boolean,
    ): FileRole {

        if (isTarget) { return FileRole.Primary; }

        const fileStem   = RoleClassifier._stem(relativePath);
        const folders    = RoleClassifier._folders(relativePath);
        const ext        = path.extname(relativePath).toLowerCase();

        // ── 1. Graph-level edge analysis (most authoritative) ─────────────────
        if (graph && primaryPath) {
            const primaryNodes = RoleClassifier._nodesForFile(graph, primaryPath);
            for (const pNode of primaryNodes) {
                const outgoing = graph.getEdgesFrom(pNode.id);
                for (const edge of outgoing) {
                    const target = graph.getNode(edge.toId);
                    if (!target?.relativePath) { continue; }
                    if (!RoleClassifier._pathsMatch(target.relativePath, relativePath)) { continue; }

                    if (edge.type === 'Implements' || target.type === 'Interface') {
                        return FileRole.Interface;
                    }
                    if (edge.type === 'Extends') {
                        return FileRole.BaseClass;
                    }
                }
            }
        }

        // ── 2. Interface name convention: starts with "I" + uppercase ─────────
        if (RoleClassifier.isInterfaceByName(relativePath)) { return FileRole.Interface; }

        // ── 3. Folder-based classification ────────────────────────────────────
        const folderRole = RoleClassifier._classifyByFolders(folders, ext);
        if (folderRole) { return folderRole; }

        // ── 4. Symbol-kind inspection: all symbols are interfaces → Interface ──
        if (symbols.length > 0 && symbols.every(s => s.kind === 'interface')) {
            return FileRole.Interface;
        }

        // ── 5. File-stem suffix patterns ──────────────────────────────────────
        const stemRole = RoleClassifier._classifyByStem(fileStem);
        if (stemRole) { return stemRole; }

        // ── 6. File extension ─────────────────────────────────────────────────
        if (ext === '.json' || ext === '.yaml' || ext === '.yml' || ext === '.xml' || ext === '.toml') {
            return FileRole.Configuration;
        }

        // ── 7. Test patterns ──────────────────────────────────────────────────
        if (RoleClassifier._isTestFile(relativePath)) { return FileRole.Test; }

        // ── 8. Default ────────────────────────────────────────────────────────
        return FileRole.Dependency;
    }

    /**
     * Classifies a batch of files.
     * Returns a Map<relativePath, FileRole>.
     */
    static classifyBatch(
        files:       { relativePath: string; symbols: WorkspaceSymbolSummary[] }[],
        graph:       DependencyGraph | null,
        primaryPath: string | null,
        targetPath:  string | null,
    ): Map<string, FileRole> {
        const result = new Map<string, FileRole>();
        for (const f of files) {
            result.set(
                f.relativePath,
                RoleClassifier.classify(
                    f.relativePath,
                    f.symbols,
                    graph,
                    primaryPath,
                    f.relativePath === targetPath,
                ),
            );
        }
        return result;
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    /** Returns the lower-case file stem (without extension). */
    private static _stem(relativePath: string): string {
        return path.basename(relativePath, path.extname(relativePath)).toLowerCase();
    }

    /** Returns all lower-case path segments. */
    private static _folders(relativePath: string): string[] {
        return relativePath.split(/[/\\]/).map(s => s.toLowerCase());
    }

    /** @deprecated Use `isInterfaceByName` directly. */
    private static _isInterfaceByName(_stem: string): boolean {
        return false; // see isInterfaceByName() for the canonical check
    }

    /**
     * True when the file base name (no ext) matches the IFoo convention.
     * We use the original relativePath for this check.
     */
    static isInterfaceByName(relativePath: string): boolean {
        const base = path.basename(relativePath, path.extname(relativePath));
        return base.length >= 2 && base[0] === 'I' && base[1] >= 'A' && base[1] <= 'Z';
    }

    private static _classifyByFolders(folders: string[], ext: string): FileRole | null {
        // Check last two folder levels (most specific)
        const relevant = folders.slice(0, -1); // exclude the file name
        for (const seg of relevant) {
            if (INTERFACE_FOLDERS.has(seg)) { return FileRole.Interface; }
            if (STORAGE_FOLDERS.has(seg))   { return FileRole.Storage; }
            if (DTO_FOLDERS.has(seg))        { return FileRole.DTO; }
            if (MODEL_FOLDERS.has(seg))      { return FileRole.Model; }
            if (UTILITY_FOLDERS.has(seg))    { return FileRole.Utility; }
            if (TEST_FOLDERS.has(seg))       { return FileRole.Test; }
            if (CONFIG_FOLDERS.has(seg))     { return FileRole.Configuration; }
        }
        return null;
    }

    private static _classifyByStem(stem: string): FileRole | null {
        // Order matters: more specific checks first
        if (STORAGE_STEMS.some(s => stem.endsWith(s))) { return FileRole.Storage; }
        if (DTO_STEMS.some(s => stem.endsWith(s)))     { return FileRole.DTO; }
        if (MODEL_STEMS.some(s => stem.endsWith(s)))   { return FileRole.Model; }
        if (UTILITY_STEMS.some(s => stem.endsWith(s))) { return FileRole.Utility; }
        if (CONFIG_STEMS.some(s => stem.endsWith(s)))  { return FileRole.Configuration; }
        return null;
    }

    private static _isTestFile(relativePath: string): boolean {
        const lower = relativePath.toLowerCase();
        return lower.includes('.test.') ||
               lower.includes('.spec.') ||
               lower.includes('/__tests__/') ||
               lower.includes('/test/') ||
               lower.includes('/tests/') ||
               lower.includes('/spec/');
    }

    private static _nodesForFile(graph: DependencyGraph, relativePath: string) {
        return graph.getNodes().filter(n => n.relativePath === relativePath);
    }

    /** True when two workspace-relative paths refer to the same file. */
    private static _pathsMatch(a: string, b: string): boolean {
        return a.replace(/\\/g, '/') === b.replace(/\\/g, '/');
    }
}
