import { IFileParser }                               from './IFileParser';
import { IndexedSymbol, SymbolKind }                 from '../../../models/indexing/IndexedSymbol';

// ── Reusable keyword filter ───────────────────────────────────────────────────

const TS_KEYWORDS = new Set([
    'if','else','for','of','in','while','do','switch','case','break','continue',
    'return','try','catch','finally','throw','new','this','super','null','undefined',
    'true','false','typeof','instanceof','void','delete','class','interface',
    'function','const','let','var','type','enum','import','export','from','default',
    'extends','implements','abstract','static','async','await','public','private',
    'protected','readonly','declare','module','namespace','get','set','yield','as',
    'is','keyof','infer','never','any','unknown','never','object','symbol','bigint',
]);

// ── Pattern definitions (compiled once at module load) ───────────────────────

interface PatternEntry { readonly kind: SymbolKind; readonly re: RegExp; }

const PATTERNS: ReadonlyArray<PatternEntry> = [
    // Import source module paths
    {
        kind: 'import',
        re:   /^\s*import\s+(?:type\s+)?.*?\s+from\s+['"]([^'"]+)['"]/gm,
    },
    // Class declarations (including abstract)
    {
        kind: 'class',
        re:   /(?:^|\s)(?:abstract\s+)?class\s+(\w+)/gm,
    },
    // Interface declarations
    {
        kind: 'interface',
        re:   /(?:^|\s)interface\s+(\w+)/gm,
    },
    // Enum declarations (including const enum)
    {
        kind: 'enum',
        re:   /(?:^|\s)(?:const\s+)?enum\s+(\w+)/gm,
    },
    // Type alias declarations
    {
        kind: 'type',
        re:   /(?:^|\s)type\s+(\w+)\s*(?:<[^>]*>)?\s*=/gm,
    },
    // Named function declarations
    {
        kind: 'function',
        re:   /(?:^|\s)function\s+(\w+)\s*\(/gm,
    },
    // Arrow functions: `const|let name [: type] = [async] (`
    {
        kind: 'arrowFunction',
        re:   /\b(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?\s*=\s*(?:async\s+)?\(/gm,
    },
    // SCREAMING_CASE module-level constants (min 3 chars, all uppercase + underscore)
    {
        kind: 'constant',
        re:   /\bconst\s+([A-Z_][A-Z0-9_]{2,})\s*(?::[^=\n]+)?\s*=/gm,
    },
    // Class methods — at least one access/modifier keyword before the name
    {
        kind: 'method',
        re:   /^\s+(?:(?:public|private|protected|static|async|abstract|override|readonly)\s+)+(\w+)\s*(?:<[^>]*>)?\s*\(/gm,
    },
];

// ── Parser ────────────────────────────────────────────────────────────────────

/**
 * Extracts symbols from TypeScript and JavaScript files.
 * JavaScript files share this parser since the grammar subset covered is valid in both.
 */
export class TypeScriptParser implements IFileParser {
    parse(content: string): IndexedSymbol[] {
        const symbols: IndexedSymbol[] = [];
        const seen = new Set<string>();

        for (const { kind, re } of PATTERNS) {
            re.lastIndex = 0;
            let m: RegExpExecArray | null;
            while ((m = re.exec(content)) !== null) {
                const name = m[1]?.trim();
                if (this.isValid(name, kind)) {
                    const key = `${kind}:${name}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        symbols.push({ name, kind });
                    }
                }
            }
        }

        return symbols;
    }

    private isValid(name: string | undefined, kind: SymbolKind): name is string {
        if (!name || name.length === 0 || name.length >= 256) { return false; }
        // Module paths (imports) may contain slashes, dots, and @-scopes — allow them
        if (kind === 'import') { return true; }
        return !TS_KEYWORDS.has(name);
    }
}
