/** All symbol kinds extractable by file parsers across all supported languages. */
export type SymbolKind =
    // ── C# ────────────────────────────────────────────────────────────────────
    | 'namespace' | 'using'
    | 'class' | 'interface' | 'enum' | 'struct' | 'record'
    | 'method' | 'property' | 'field'
    // ── TypeScript / JavaScript ───────────────────────────────────────────────
    | 'import' | 'export'
    | 'function' | 'arrowFunction'
    | 'type' | 'constant'
    // ── Shared ────────────────────────────────────────────────────────────────
    | 'heading'       // Markdown headings
    | 'topLevelKey'   // JSON root keys
    | 'rootKey';      // YAML root keys

/** A single named symbol extracted from a source file. */
export interface IndexedSymbol {
    readonly name:        string;
    readonly kind:        SymbolKind;
    /** 1-based line number within the source file, if determinable. */
    readonly line?:       number;
    readonly visibility?: 'public' | 'private' | 'protected' | 'internal';
    readonly isStatic?:   boolean;
}
