import { DependencyNode } from './DependencyNode';
import { DependencyEdge } from './DependencyEdge';

/**
 * Immutable in-memory representation of the workspace dependency graph.
 *
 * Maintains internal adjacency indexes so that per-node edge lookups
 * are O(1) rather than requiring a full scan of the edge list.
 *
 * Constructed by DependencyGraphBuilderService and stored in
 * DependencyGraphStorage. No caller should modify this object directly.
 */
export class DependencyGraph {
    private readonly _nodes:     ReadonlyMap<string, DependencyNode>;
    private readonly _edges:     ReadonlyMap<string, DependencyEdge>;
    /** nodeId → outgoing edges */
    private readonly _fromIndex: ReadonlyMap<string, DependencyEdge[]>;
    /** nodeId → incoming edges */
    private readonly _toIndex:   ReadonlyMap<string, DependencyEdge[]>;

    /** ISO 8601 timestamp when the graph was built. */
    readonly builtAt:   string;
    /** Duration of the build pass in milliseconds. */
    readonly elapsedMs: number;

    constructor(
        nodes:     DependencyNode[],
        edges:     DependencyEdge[],
        builtAt:   string,
        elapsedMs: number,
    ) {
        this._nodes = new Map(nodes.map(n => [n.id, n]));
        this._edges = new Map(edges.map(e => [e.id, e]));

        const fromMap = new Map<string, DependencyEdge[]>();
        const toMap   = new Map<string, DependencyEdge[]>();
        for (const e of edges) {
            if (!fromMap.has(e.fromId)) { fromMap.set(e.fromId, []); }
            fromMap.get(e.fromId)!.push(e);
            if (!toMap.has(e.toId))   { toMap.set(e.toId, []); }
            toMap.get(e.toId)!.push(e);
        }
        this._fromIndex = fromMap;
        this._toIndex   = toMap;

        this.builtAt   = builtAt;
        this.elapsedMs = elapsedMs;
    }

    /** Returns the node with the given id, or undefined. */
    getNode(id: string): DependencyNode | undefined {
        return this._nodes.get(id);
    }

    /** Returns all nodes. */
    getNodes(): DependencyNode[] {
        return Array.from(this._nodes.values());
    }

    /** Returns all edges. */
    getEdges(): DependencyEdge[] {
        return Array.from(this._edges.values());
    }

    /** Returns all edges originating from the given node. */
    getEdgesFrom(nodeId: string): DependencyEdge[] {
        return this._fromIndex.get(nodeId) ?? [];
    }

    /** Returns all edges pointing to the given node. */
    getEdgesTo(nodeId: string): DependencyEdge[] {
        return this._toIndex.get(nodeId) ?? [];
    }

    /** Returns the sum of incoming and outgoing edge counts for a node. */
    getTotalEdgeCount(nodeId: string): number {
        return (this._fromIndex.get(nodeId)?.length ?? 0) +
               (this._toIndex.get(nodeId)?.length   ?? 0);
    }
}
