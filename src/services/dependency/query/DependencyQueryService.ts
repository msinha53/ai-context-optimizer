import { DependencyEdge }           from '../../../models/dependency/DependencyEdge';
import { DependencyGraph }           from '../../../models/dependency/DependencyGraph';
import { DependencyNode }            from '../../../models/dependency/DependencyNode';
import { DependencyNodeType }        from '../../../models/dependency/DependencyType';
import { DependencyGraphStorage }    from '../DependencyGraphStorage';
import { ILogger }                   from '../../../models/ILogger';
import { IDependencyQueryService }   from '../../../interfaces/dependency/query/IDependencyQueryService';
import { DependencyNodeSummary }     from '../../../models/dependency/query/DependencyNodeSummary';
import { DependencyRelationship }    from '../../../models/dependency/query/DependencyRelationship';
import { DependencyPath }            from '../../../models/dependency/query/DependencyPath';
import { DependencyQueryResult }     from '../../../models/dependency/query/DependencyQueryResult';
import { DependencyCycle }           from '../../../models/dependency/query/DependencyCycle';
import { DependencyImpactReport }    from '../../../models/dependency/query/DependencyImpactReport';
import { DependencyQueryStatistics } from '../../../models/dependency/query/DependencyQueryStatistics';
import { QuerySearchOptions }        from '../../../models/dependency/query/QuerySearchOptions';

/**
 * Read-only query engine over the in-memory dependency graph.
 *
 * Design principles:
 * - Never modifies the graph or triggers a rebuild.
 * - Returns empty collections (never throws) when the graph is absent or
 *   a requested node does not exist.
 * - Caches expensive computations (cycle detection, topology statistics)
 *   per graph build; cache is invalidated automatically when the stored
 *   graph is replaced.
 */
export class DependencyQueryService implements IDependencyQueryService {

    // ── Cache fields (invalidated when graph.builtAt changes) ─────────────────
    private _cacheKey:   string | null = null;
    private _cycleCache: DependencyCycle[]          | null = null;
    private _statsCache: DependencyQueryStatistics  | null = null;

    constructor(
        private readonly storage: DependencyGraphStorage,
        private readonly logger:  ILogger,
    ) {}

    // ─────────────────────────────────────────────────────────────────────────
    // Internal helpers
    // ─────────────────────────────────────────────────────────────────────────

    private graph(): DependencyGraph | null {
        return this.storage.getGraph();
    }

    /**
     * Compares the stored graph's builtAt timestamp against the cached key.
     * Clears all caches when a newer graph has been stored.
     */
    private checkCache(): void {
        const g   = this.graph();
        const key = g?.builtAt ?? null;
        if (key !== this._cacheKey) {
            this._cacheKey   = key;
            this._cycleCache = null;
            this._statsCache = null;
        }
    }

    private toSummary(node: DependencyNode, g: DependencyGraph): DependencyNodeSummary {
        const incoming = g.getEdgesTo(node.id).length;
        const outgoing = g.getEdgesFrom(node.id).length;
        return {
            id:            node.id,
            label:         node.label,
            type:          node.type,
            relativePath:  node.relativePath,
            line:          node.line,
            incomingEdges: incoming,
            outgoingEdges: outgoing,
            totalEdges:    incoming + outgoing,
        };
    }

    private emptyResult(nodeId: string): DependencyQueryResult {
        return {
            nodeId,
            nodeSummary:          null,
            directDependencies:   [],
            indirectDependencies: [],
            totalDirectCount:     0,
            totalIndirectCount:   0,
            maxDepth:             0,
        };
    }

    /**
     * BFS traversal from a single start node, following edges in the given
     * direction.  Returns all reachable summaries plus the set of direct
     * (depth-1) node ids and the maximum depth reached.
     */
    private collectReachable(
        startId:   string,
        g:         DependencyGraph,
        direction: 'outward' | 'inward',
    ): { directIds: Set<string>; all: DependencyNodeSummary[]; maxDepth: number } {
        const visited   = new Set<string>([startId]);
        const directIds = new Set<string>();
        const all:      DependencyNodeSummary[] = [];
        const queue:    Array<{ id: string; depth: number }> = [];

        const neighbours = direction === 'outward'
            ? (id: string): string[] => g.getEdgesFrom(id).map(e => e.toId)
            : (id: string): string[] => g.getEdgesTo(id).map(e => e.fromId);

        // Seed with depth-1 neighbours
        for (const nbr of neighbours(startId)) {
            if (!visited.has(nbr)) {
                visited.add(nbr);
                directIds.add(nbr);
                const n = g.getNode(nbr);
                if (n) { all.push(this.toSummary(n, g)); }
                queue.push({ id: nbr, depth: 1 });
            }
        }

        let maxDepth = queue.length > 0 ? 1 : 0;
        let qi       = 0;

        while (qi < queue.length) {
            const { id, depth } = queue[qi++];
            for (const nbr of neighbours(id)) {
                if (!visited.has(nbr)) {
                    visited.add(nbr);
                    const n        = g.getNode(nbr);
                    const newDepth = depth + 1;
                    if (newDepth > maxDepth) { maxDepth = newDepth; }
                    if (n) { all.push(this.toSummary(n, g)); }
                    queue.push({ id: nbr, depth: newDepth });
                }
            }
        }

        return { directIds, all, maxDepth };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Direct traversal
    // ─────────────────────────────────────────────────────────────────────────

    findDependencies(nodeId: string): DependencyQueryResult {
        const g = this.graph();
        if (!g) { return this.emptyResult(nodeId); }

        const { directIds, all, maxDepth } = this.collectReachable(nodeId, g, 'outward');
        const node = g.getNode(nodeId);
        return {
            nodeId,
            nodeSummary:          node ? this.toSummary(node, g) : null,
            directDependencies:   all.filter(n =>  directIds.has(n.id)),
            indirectDependencies: all.filter(n => !directIds.has(n.id)),
            totalDirectCount:     directIds.size,
            totalIndirectCount:   all.length - directIds.size,
            maxDepth,
        };
    }

    findDependents(nodeId: string): DependencyQueryResult {
        const g = this.graph();
        if (!g) { return this.emptyResult(nodeId); }

        const { directIds, all, maxDepth } = this.collectReachable(nodeId, g, 'inward');
        const node = g.getNode(nodeId);
        return {
            nodeId,
            nodeSummary:          node ? this.toSummary(node, g) : null,
            directDependencies:   all.filter(n =>  directIds.has(n.id)),
            indirectDependencies: all.filter(n => !directIds.has(n.id)),
            totalDirectCount:     directIds.size,
            totalIndirectCount:   all.length - directIds.size,
            maxDepth,
        };
    }

    findDirectDependencies(nodeId: string): DependencyNodeSummary[] {
        const g = this.graph();
        if (!g) { return []; }
        return g.getEdgesFrom(nodeId)
            .map(e => g.getNode(e.toId))
            .filter((n): n is DependencyNode => n !== undefined)
            .map(n => this.toSummary(n, g));
    }

    findIndirectDependencies(nodeId: string): DependencyNodeSummary[] {
        const g = this.graph();
        if (!g) { return []; }
        const { directIds, all } = this.collectReachable(nodeId, g, 'outward');
        return all.filter(n => !directIds.has(n.id));
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Path finding — BFS
    // ─────────────────────────────────────────────────────────────────────────

    findShortestPath(sourceNodeId: string, targetNodeId: string): DependencyPath | null {
        const g = this.graph();
        if (!g) { return null; }

        // Trivial: same node
        if (sourceNodeId === targetNodeId) {
            const n = g.getNode(sourceNodeId);
            if (!n) { return null; }
            return {
                sourceId:      sourceNodeId,
                targetId:      targetNodeId,
                nodes:         [this.toSummary(n, g)],
                relationships: [],
                length:        0,
            };
        }

        const visited  = new Set<string>([sourceNodeId]);
        const prev     = new Map<string, string>();           // id → fromId
        const prevEdge = new Map<string, DependencyEdge>();   // id → arriving edge
        const queue    = [sourceNodeId];
        let   found    = false;
        let   qi       = 0;

        while (qi < queue.length && !found) {
            const current = queue[qi++];
            for (const e of g.getEdgesFrom(current)) {
                if (!visited.has(e.toId)) {
                    visited.add(e.toId);
                    prev.set(e.toId, current);
                    prevEdge.set(e.toId, e);
                    if (e.toId === targetNodeId) { found = true; break; }
                    queue.push(e.toId);
                }
            }
        }

        if (!found) { return null; }

        // Reconstruct path by walking backwards through `prev`
        const pathIds: string[] = [];
        let cur = targetNodeId;
        while (cur !== sourceNodeId) {
            pathIds.unshift(cur);
            cur = prev.get(cur)!;
        }
        pathIds.unshift(sourceNodeId);

        const pathNodes: DependencyNodeSummary[] = pathIds
            .map(id => g.getNode(id))
            .filter((n): n is DependencyNode => n !== undefined)
            .map(n => this.toSummary(n, g));

        const relationships: DependencyRelationship[] = [];
        for (let i = 0; i < pathIds.length - 1; i++) {
            const toId = pathIds[i + 1];
            const e    = prevEdge.get(toId);
            if (e && pathNodes[i] && pathNodes[i + 1]) {
                relationships.push({ fromNode: pathNodes[i], toNode: pathNodes[i + 1], edgeType: e.type });
            }
        }

        return {
            sourceId:      sourceNodeId,
            targetId:      targetNodeId,
            nodes:         pathNodes,
            relationships,
            length:        relationships.length,
        };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Cycle detection — iterative DFS with recursion-stack emulation
    // ─────────────────────────────────────────────────────────────────────────

    findCycles(): DependencyCycle[] {
        this.checkCache();
        if (this._cycleCache !== null) { return this._cycleCache; }

        const g = this.graph();
        if (!g) { this._cycleCache = []; return []; }

        const allNodes = g.getNodes();
        const visited  = new Set<string>();
        const inStack  = new Set<string>();
        const stack:   string[] = [];
        const result:  DependencyCycle[] = [];
        const seen     = new Set<string>(); // deduplicate cycle fingerprints

        const dfs = (id: string): void => {
            visited.add(id);
            inStack.add(id);
            stack.push(id);

            for (const e of g.getEdgesFrom(id)) {
                const nbr = e.toId;
                if (!visited.has(nbr)) {
                    dfs(nbr);
                } else if (inStack.has(nbr)) {
                    // Back-edge found: extract cycle from stack
                    const startIdx = stack.lastIndexOf(nbr);
                    if (startIdx !== -1) {
                        const cycleIds = stack.slice(startIdx);
                        const key      = [...cycleIds].sort().join('\x00');
                        if (!seen.has(key)) {
                            seen.add(key);
                            const cycleNodes = cycleIds
                                .map(cid => g.getNode(cid))
                                .filter((n): n is DependencyNode => n !== undefined)
                                .map(n => this.toSummary(n, g));
                            result.push({ id: key, nodes: cycleNodes, length: cycleNodes.length });
                        }
                    }
                }
            }

            inStack.delete(id);
            stack.pop();
        };

        try {
            for (const node of allNodes) {
                if (!visited.has(node.id)) {
                    dfs(node.id);
                }
            }
        } catch (err) {
            // Guard against stack overflow on pathologically deep graphs
            this.logger.error('[DependencyQueryService] Cycle detection aborted', err instanceof Error ? err : undefined);
        }

        this._cycleCache = result;
        return result;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Connectivity rankings
    // ─────────────────────────────────────────────────────────────────────────

    findMostConnectedNodes(limit: number): DependencyNodeSummary[] {
        const g = this.graph();
        if (!g) { return []; }
        return g.getNodes()
            .map(n => this.toSummary(n, g))
            .sort((a, b) => b.totalEdges - a.totalEdges)
            .slice(0, Math.max(0, limit));
    }

    findLeastConnectedNodes(limit: number): DependencyNodeSummary[] {
        const g = this.graph();
        if (!g) { return []; }
        // Exclude isolated nodes (0 edges) — use findIsolatedNodes() for those
        return g.getNodes()
            .filter(n => g.getTotalEdgeCount(n.id) > 0)
            .map(n => this.toSummary(n, g))
            .sort((a, b) => a.totalEdges - b.totalEdges)
            .slice(0, Math.max(0, limit));
    }

    findIsolatedNodes(): DependencyNodeSummary[] {
        const g = this.graph();
        if (!g) { return []; }
        return g.getNodes()
            .filter(n => g.getTotalEdgeCount(n.id) === 0)
            .map(n => this.toSummary(n, g));
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Filtering
    // ─────────────────────────────────────────────────────────────────────────

    findNodesByType(type: DependencyNodeType): DependencyNodeSummary[] {
        const g = this.graph();
        if (!g) { return []; }
        return g.getNodes()
            .filter(n => n.type === type)
            .map(n => this.toSummary(n, g));
    }

    findNodesByName(keyword: string, options?: QuerySearchOptions): DependencyNodeSummary[] {
        const g = this.graph();
        if (!g || !keyword) { return []; }

        const { exactMatch = false, filterByType } = options ?? {};
        const lower = keyword.toLowerCase();

        return g.getNodes()
            .filter(n => {
                if (filterByType && n.type !== filterByType) { return false; }
                const nodeLabel = n.label.toLowerCase();
                return exactMatch ? nodeLabel === lower : nodeLabel.includes(lower);
            })
            .map(n => this.toSummary(n, g));
    }

    findNamespaces(): DependencyNodeSummary[] {
        return this.findNodesByType('Namespace');
    }

    findConfigurationNodes(): DependencyNodeSummary[] {
        return this.findNodesByType('Configuration');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Impact analysis
    // ─────────────────────────────────────────────────────────────────────────

    generateImpactReport(nodeId: string): DependencyImpactReport {
        const empty: DependencyImpactReport = {
            node:                 null,
            directDependencies:   [],
            indirectDependencies: [],
            affectedFiles:        [],
            affectedSymbols:      [],
            dependencyDepth:      0,
            connectivityScore:    0,
        };

        const g = this.graph();
        if (!g) { return empty; }

        const node = g.getNode(nodeId);
        if (!node) { return empty; }

        // What this node depends on (outward traversal)
        const { directIds: depDirectIds, all: depsAll, maxDepth } =
            this.collectReachable(nodeId, g, 'outward');

        // Who depends on this node (inward traversal — the "affected" set)
        const { all: dependentsAll } = this.collectReachable(nodeId, g, 'inward');

        const affectedFiles = [
            ...new Set(dependentsAll.filter(n => n.relativePath).map(n => n.relativePath)),
        ];

        // Connectivity score: ratio of this node's edges to the max in the graph
        const allEdgeCounts    = g.getNodes().map(n => g.getTotalEdgeCount(n.id));
        const maxPossibleEdges = Math.max(1, ...allEdgeCounts);
        const connectivityScore = Math.round((g.getTotalEdgeCount(nodeId) / maxPossibleEdges) * 100);

        return {
            node:                 this.toSummary(node, g),
            directDependencies:   depsAll.filter(n =>  depDirectIds.has(n.id)),
            indirectDependencies: depsAll.filter(n => !depDirectIds.has(n.id)),
            affectedFiles,
            affectedSymbols:      dependentsAll,
            dependencyDepth:      maxDepth,
            connectivityScore,
        };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Statistics
    // ─────────────────────────────────────────────────────────────────────────

    getQueryStatistics(): DependencyQueryStatistics {
        this.checkCache();
        if (this._statsCache !== null) { return this._statsCache; }

        const emptyStats: DependencyQueryStatistics = {
            averageGraphDepth:   0,
            maximumGraphDepth:   0,
            averageConnectivity: 0,
            mostConnectedNode:   null,
            mostReferencedNode:  null,
            totalCycles:         0,
            isolatedNodeCount:   0,
        };

        const g = this.graph();
        if (!g) { this._statsCache = emptyStats; return emptyStats; }

        const nodes = g.getNodes();
        if (nodes.length === 0) { this._statsCache = emptyStats; return emptyStats; }

        // Isolated count
        const isolatedCount = nodes.filter(n => g.getTotalEdgeCount(n.id) === 0).length;

        // Most connected (highest total edges)
        let mcNode: DependencyNode | undefined;
        let mcMax  = -1;
        for (const n of nodes) {
            const total = g.getTotalEdgeCount(n.id);
            if (total > mcMax) { mcMax = total; mcNode = n; }
        }

        // Most referenced (highest incoming edges)
        let mrNode: DependencyNode | undefined;
        let mrMax  = -1;
        for (const n of nodes) {
            const inc = g.getEdgesTo(n.id).length;
            if (inc > mrMax) { mrMax = inc; mrNode = n; }
        }

        // Average connectivity (non-isolated nodes only)
        const nonIsolated  = nodes.filter(n => g.getTotalEdgeCount(n.id) > 0);
        const edgeSum      = nonIsolated.reduce((s, n) => s + g.getTotalEdgeCount(n.id), 0);
        const avgConnectivity = nonIsolated.length > 0
            ? Math.round((edgeSum / nonIsolated.length) * 100) / 100
            : 0;

        // Graph depth (BFS from source nodes)
        const { avgDepth, maxDepth } = this.computeGraphDepths(g, nodes);

        // Cycles (uses internal cache)
        const cycles = this.findCycles();

        const stats: DependencyQueryStatistics = {
            averageGraphDepth:   avgDepth,
            maximumGraphDepth:   maxDepth,
            averageConnectivity: avgConnectivity,
            mostConnectedNode:   mcNode ? this.toSummary(mcNode, g) : null,
            mostReferencedNode:  mrNode ? this.toSummary(mrNode, g) : null,
            totalCycles:         cycles.length,
            isolatedNodeCount:   isolatedCount,
        };

        this._statsCache = stats;
        return stats;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Private graph-depth helpers
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Computes BFS-based depth statistics by traversing outward from every
     * source node (a node with no incoming edges that has at least one
     * outgoing edge). Cycles are safe because BFS tracks visited nodes.
     */
    private computeGraphDepths(
        g:     DependencyGraph,
        nodes: DependencyNode[],
    ): { avgDepth: number; maxDepth: number } {
        const sourceNodes = nodes.filter(
            n => g.getEdgesTo(n.id).length === 0 && g.getEdgesFrom(n.id).length > 0,
        );

        if (sourceNodes.length === 0) { return { avgDepth: 0, maxDepth: 0 }; }

        let totalDepth = 0;
        let maxDepth   = 0;

        for (const src of sourceNodes) {
            const d = this.bfsMaxDepth(src.id, g);
            totalDepth += d;
            if (d > maxDepth) { maxDepth = d; }
        }

        const avgDepth = Math.round((totalDepth / sourceNodes.length) * 100) / 100;
        return { avgDepth, maxDepth };
    }

    /** BFS from startId following outgoing edges; returns the maximum depth reached. */
    private bfsMaxDepth(startId: string, g: DependencyGraph): number {
        const visited = new Set<string>([startId]);
        const queue:  Array<{ id: string; depth: number }> = [{ id: startId, depth: 0 }];
        let   maxDepth = 0;
        let   qi       = 0;

        while (qi < queue.length) {
            const { id, depth } = queue[qi++];
            for (const e of g.getEdgesFrom(id)) {
                if (!visited.has(e.toId)) {
                    visited.add(e.toId);
                    const newDepth = depth + 1;
                    if (newDepth > maxDepth) { maxDepth = newDepth; }
                    queue.push({ id: e.toId, depth: newDepth });
                }
            }
        }

        return maxDepth;
    }
}
