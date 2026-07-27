import { IDependencyGraphService }   from '../../interfaces/dependency/IDependencyGraphService';
import { IWorkspaceQueryService }     from '../../interfaces/query/IWorkspaceQueryService';
import { ILogger }                    from '../../models/ILogger';
import { DependencyGraph }            from '../../models/dependency/DependencyGraph';
import { DependencyNode }             from '../../models/dependency/DependencyNode';
import { DependencyEdge }             from '../../models/dependency/DependencyEdge';
import { DependencyNodeType,
         DependencyEdgeType }         from '../../models/dependency/DependencyType';
import { DependencyStatistics,
         DependencyTopNode }          from '../../models/dependency/DependencyStatistics';
import { DependencyGraphStorage }     from './DependencyGraphStorage';
import { WorkspaceFileSummary }       from '../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary }     from '../../models/query/WorkspaceSymbolSummary';

// ── Symbol-kind → node-type mapping ──────────────────────────────────────────

/** Symbol kinds that become graph nodes. */
const KIND_TO_NODE_TYPE: Readonly<Record<string, DependencyNodeType | undefined>> = {
    class:         'Class',
    interface:     'Interface',
    method:        'Method',
    function:      'Function',
    arrowFunction: 'Function',
    enum:          'Enum',
    struct:        'Struct',
    record:        'Record',
    namespace:     'Namespace',
};

// ── Service ───────────────────────────────────────────────────────────────────

/**
 * Builds an in-memory symbol dependency graph from the current workspace index.
 *
 * Build strategy (no filesystem or parser access):
 * 1. Query all files and all symbols from IWorkspaceQueryService.
 * 2. Create File / Configuration nodes for every indexed file.
 * 3. For each symbol:
 *    - Meaningful symbol kinds (class, interface, …) → create a typed node
 *      and a Contains edge from the parent file node.
 *    - 'import' kind (TypeScript/JS) → resolve relative path; if found in
 *      the index, create an Imports edge from the file node to the target.
 *    - 'using' kind (C#) → create / reuse an external Namespace node and
 *      add a DependsOn edge from the file node.
 * 4. Deduplicate edges, compute statistics, store results.
 */
export class DependencyGraphBuilderService implements IDependencyGraphService {
    private _building = false;
    private readonly _handlers: Array<(graph: DependencyGraph) => void> = [];

    constructor(
        private readonly queryService: IWorkspaceQueryService,
        private readonly storage:      DependencyGraphStorage,
        private readonly logger:       ILogger,
    ) {}

    // ── IDependencyGraphService ───────────────────────────────────────────────

    getGraph(): DependencyGraph | null {
        return this.storage.getGraph();
    }

    isBuilding(): boolean {
        return this._building;
    }

    getStatistics(): DependencyStatistics | null {
        return this.storage.getStatistics();
    }

    onGraphReady(handler: (graph: DependencyGraph) => void): void {
        this._handlers.push(handler);
    }

    async buildGraph(): Promise<DependencyGraph> {
        const existing = this.storage.getGraph();
        if (this._building) { return existing ?? this.rebuildGraph(); }
        if (existing !== null) { return existing; }
        return this.rebuildGraph();
    }

    async rebuildGraph(): Promise<DependencyGraph> {
        this._building = true;
        this.logger.info('[DependencyGraphBuilder] Build started');
        const t0 = Date.now();

        try {
            if (!this.queryService.isIndexAvailable()) {
                this.logger.warn('[DependencyGraphBuilder] Workspace index not available — building empty graph');
                return this.storeAndReturn([], [], t0);
            }

            const files   = this.queryService.getFiles();
            const symbols = this.queryService.getAllSymbols();
            this.logger.info(`[DependencyGraphBuilder] Processing ${files.length} file(s), ${symbols.length} symbol(s)`);

            // Build path lookup for resolving TypeScript relative imports
            const pathIndex = this.buildPathIndex(files);

            // Group symbols by the file they originate from
            const symbolsByFile = this.groupSymbolsByFile(symbols);

            const nodes:   DependencyNode[] = [];
            const edges:   DependencyEdge[] = [];
            const nodeIds: Set<string>      = new Set();

            for (const file of files) {
                try {
                    this.processFile(
                        file,
                        symbolsByFile.get(file.relativePath) ?? [],
                        nodes, edges, nodeIds, pathIndex,
                    );
                } catch (err) {
                    this.logger.error(
                        `[DependencyGraphBuilder] Error processing ${file.relativePath}: ${String(err)}`,
                        err instanceof Error ? err : undefined,
                    );
                }
            }

            const uniqueEdges = this.deduplicateEdges(edges);
            return this.storeAndReturn(nodes, uniqueEdges, t0);
        } finally {
            this._building = false;
        }
    }

    // ── Private: build helpers ────────────────────────────────────────────────

    /**
     * Stores the built graph + statistics, fires handlers, and returns the graph.
     */
    private storeAndReturn(
        nodes:     DependencyNode[],
        edges:     DependencyEdge[],
        startTime: number,
    ): DependencyGraph {
        const elapsedMs = Date.now() - startTime;
        const graph     = new DependencyGraph(nodes, edges, new Date().toISOString(), elapsedMs);
        const stats     = this.computeStatistics(graph);

        this.storage.store(graph, stats);

        this.logger.info(
            `[DependencyGraphBuilder] Complete — ${nodes.length} node(s), ` +
            `${edges.length} edge(s), ${elapsedMs}ms`,
        );

        for (const h of this._handlers) {
            try { h(graph); } catch { /* handler errors must not abort the builder */ }
        }
        return graph;
    }

    /**
     * Builds a normalised path → WorkspaceFileSummary lookup used to resolve
     * TypeScript relative imports to concrete files in the index.
     * Entries are keyed both with and without the file extension, lower-cased.
     */
    private buildPathIndex(files: WorkspaceFileSummary[]): Map<string, WorkspaceFileSummary> {
        const index = new Map<string, WorkspaceFileSummary>();
        for (const file of files) {
            const lower = file.relativePath.toLowerCase().replace(/\\/g, '/');
            index.set(lower, file);
            const withoutExt = lower.replace(/\.[^./]+$/, '');
            index.set(withoutExt, file);
        }
        return index;
    }

    /** Groups symbols by their source file's relative path. */
    private groupSymbolsByFile(
        symbols: WorkspaceSymbolSummary[],
    ): Map<string, WorkspaceSymbolSummary[]> {
        const map = new Map<string, WorkspaceSymbolSummary[]>();
        for (const sym of symbols) {
            const bucket = map.get(sym.relativePath) ?? [];
            bucket.push(sym);
            map.set(sym.relativePath, bucket);
        }
        return map;
    }

    /**
     * Processes one file: creates its file/config node and then iterates
     * its symbols to produce child nodes and dependency edges.
     */
    private processFile(
        file:      WorkspaceFileSummary,
        symbols:   WorkspaceSymbolSummary[],
        nodes:     DependencyNode[],
        edges:     DependencyEdge[],
        nodeIds:   Set<string>,
        pathIndex: Map<string, WorkspaceFileSummary>,
    ): void {
        // JSON files are classified as Configuration; everything else is File
        const fileNodeType: DependencyNodeType =
            file.extension === '.json' ? 'Configuration' : 'File';

        const fileNodeId = this.makeNodeId(fileNodeType, file.relativePath, file.fileName);
        if (!nodeIds.has(fileNodeId)) {
            nodeIds.add(fileNodeId);
            nodes.push({ id: fileNodeId, type: fileNodeType, label: file.fileName, relativePath: file.relativePath });
        }

        for (const sym of symbols) {
            this.processSymbol(sym, fileNodeId, file, nodes, edges, nodeIds, pathIndex);
        }
    }

    /** Processes one symbol within a file, producing nodes and/or edges. */
    private processSymbol(
        sym:        WorkspaceSymbolSummary,
        fileNodeId: string,
        file:       WorkspaceFileSummary,
        nodes:      DependencyNode[],
        edges:      DependencyEdge[],
        nodeIds:    Set<string>,
        pathIndex:  Map<string, WorkspaceFileSummary>,
    ): void {
        const nodeType = KIND_TO_NODE_TYPE[sym.kind];

        if (nodeType) {
            // Symbol becomes a node; add a Contains edge from the parent file
            const symNodeId = this.makeNodeId(nodeType, file.relativePath, sym.name);
            if (!nodeIds.has(symNodeId)) {
                nodeIds.add(symNodeId);
                nodes.push({ id: symNodeId, type: nodeType, label: sym.name, relativePath: file.relativePath, line: sym.line });
            }
            edges.push(this.makeEdge(fileNodeId, symNodeId, 'Contains'));
            return;
        }

        if (sym.kind === 'import') {
            // TypeScript/JS import — resolve relative paths to workspace files
            const target = this.resolveImport(sym.name, file.relativePath, pathIndex);
            if (target) {
                const targetType: DependencyNodeType =
                    target.extension === '.json' ? 'Configuration' : 'File';
                const targetNodeId = this.makeNodeId(targetType, target.relativePath, target.fileName);
                edges.push(this.makeEdge(fileNodeId, targetNodeId, 'Imports'));
            }
            return;
        }

        if (sym.kind === 'using') {
            // C# using directive — link to a (possibly external) namespace node
            const nsNodeId = `Namespace:::${sym.name}`;
            if (!nodeIds.has(nsNodeId)) {
                nodeIds.add(nsNodeId);
                nodes.push({ id: nsNodeId, type: 'Namespace', label: sym.name, relativePath: '' });
            }
            edges.push(this.makeEdge(fileNodeId, nsNodeId, 'DependsOn'));
        }
        // All other symbol kinds (property, heading, topLevelKey, etc.) are
        // edge-only information already captured above, or not relevant here.
    }

    /**
     * Attempts to resolve a TypeScript/JS relative import path to a file in
     * the workspace index.  Non-relative imports (npm packages, node built-ins)
     * are intentionally ignored.
     */
    private resolveImport(
        importPath:      string,
        currentFilePath: string,
        pathIndex:       Map<string, WorkspaceFileSummary>,
    ): WorkspaceFileSummary | undefined {
        if (!importPath.startsWith('.')) { return undefined; }

        const dir      = currentFilePath.replace(/\\/g, '/').split('/').slice(0, -1).join('/');
        const resolved = this.normalizePath(dir + '/' + importPath).toLowerCase();

        return pathIndex.get(resolved)
            ?? pathIndex.get(resolved + '.ts')
            ?? pathIndex.get(resolved + '.js');
    }

    /**
     * Resolves `.` and `..` segments in a forward-slash path.
     * Used for import path resolution without depending on Node's `path` module.
     */
    private normalizePath(raw: string): string {
        const parts  = raw.split('/');
        const result: string[] = [];
        for (const part of parts) {
            if (part === '..')  { result.pop(); }
            else if (part !== '.') { result.push(part); }
        }
        return result.join('/');
    }

    // ── Private: node / edge factories ───────────────────────────────────────

    private makeNodeId(type: DependencyNodeType, relativePath: string, label: string): string {
        return `${type}:${relativePath}:${label}`;
    }

    private makeEdge(fromId: string, toId: string, type: DependencyEdgeType): DependencyEdge {
        return { id: `${fromId}--${type}-->${toId}`, fromId, toId, type };
    }

    /** Removes duplicate edges (same id) while preserving insertion order. */
    private deduplicateEdges(edges: DependencyEdge[]): DependencyEdge[] {
        const seen = new Set<string>();
        return edges.filter(e => {
            if (seen.has(e.id)) { return false; }
            seen.add(e.id);
            return true;
        });
    }

    // ── Private: statistics ───────────────────────────────────────────────────

    private computeStatistics(graph: DependencyGraph): DependencyStatistics {
        const nodes = graph.getNodes();
        const edges = graph.getEdges();

        let totalClasses    = 0;
        let totalInterfaces = 0;
        let totalNamespaces = 0;
        let totalFiles      = 0;
        let totalConfig     = 0;

        for (const n of nodes) {
            switch (n.type) {
                case 'Class':         totalClasses++;    break;
                case 'Interface':     totalInterfaces++; break;
                case 'Namespace':     totalNamespaces++; break;
                case 'File':          totalFiles++;      break;
                case 'Configuration': totalConfig++;     break;
            }
        }

        const avgDeps = nodes.length > 0
            ? Math.round((edges.length / nodes.length) * 100) / 100
            : 0;

        const topConnectedNodes: DependencyTopNode[] = nodes
            .map(n => ({
                nodeId:       n.id,
                label:        n.label,
                type:         n.type as string,
                relativePath: n.relativePath,
                totalEdges:   graph.getTotalEdgeCount(n.id),
            }))
            .sort((a, b) => b.totalEdges - a.totalEdges)
            .slice(0, 10);

        return {
            totalNodes:                 nodes.length,
            totalEdges:                 edges.length,
            totalClasses,
            totalInterfaces,
            totalNamespaces,
            totalFiles,
            totalConfigFiles:           totalConfig,
            averageDependenciesPerNode: avgDeps,
            topConnectedNodes,
            builtAt:                    graph.builtAt,
            elapsedMs:                  graph.elapsedMs,
        };
    }
}
