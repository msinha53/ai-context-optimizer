/**
 * A symbol extracted from an indexed file, surfaced through the query layer.
 *
 * Uses `string` for `kind` to keep the query layer independent from the
 * indexing-layer's SymbolKind union type.
 */
export interface WorkspaceSymbolSummary {
    readonly name:         string;
    /** Symbol kind (e.g. "class", "interface", "method", "function"). */
    readonly kind:         string;
    readonly relativePath: string;
    readonly fileName:     string;
    /** 1-based line number, if available. */
    readonly line?:        number;
}
