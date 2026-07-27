import { IFileParser }                               from './IFileParser';
import { IndexedSymbol, SymbolKind }                 from '../../../models/indexing/IndexedSymbol';

// ── Reusable keyword filter ───────────────────────────────────────────────────

const CS_KEYWORDS = new Set([
    'if','else','for','foreach','while','do','switch','case','break','continue',
    'return','try','catch','finally','throw','new','this','base','null','true','false',
    'var','void','int','string','bool','double','float','long','short','byte','char',
    'object','dynamic','params','ref','out','in','get','set','add','remove','value',
    'static','readonly','const','using','namespace','class','interface','enum',
    'struct','record','public','private','protected','internal','abstract','virtual',
    'override','sealed','async','await','partial','extern','unsafe','fixed',
    'where','from','select','join','yield','when','with','init','required',
]);

// ── Pattern definitions (compiled once at module load) ───────────────────────

interface PatternEntry { readonly kind: SymbolKind; readonly re: RegExp; }

const PATTERNS: ReadonlyArray<PatternEntry> = [
    {
        kind: 'namespace',
        re:   /^\s*namespace\s+([\w.]+)/gm,
    },
    {
        // Captures full dotted namespace from `using` statements.
        // Handles: using X; | using static X; | using Alias = X;
        kind: 'using',
        re:   /^\s*using\s+(?:static\s+)?(?:[\w.]*\s*=\s*)?([\w]+(?:\.[\w]+)*)\s*;/gm,
    },
    { kind: 'class',     re: /\bclass\s+(\w+)/g },
    { kind: 'interface', re: /\binterface\s+(\w+)/g },
    { kind: 'enum',      re: /\benum\s+(\w+)/g },
    { kind: 'struct',    re: /\bstruct\s+(\w+)/g },
    { kind: 'record',    re: /\brecord\s+(\w+)/g },
    {
        // Method declarations: require at least one C# access/modifier keyword
        // before the return type + method name + opening paren.
        kind: 'method',
        re:   /^\s*(?:(?:public|private|protected|internal|static|virtual|override|abstract|async|new|sealed|extern)\s+)+(?:[\w<>?\[\].,\s]+\s)(\w+)\s*\(/gm,
    },
    {
        // Property declarations: modifiers + type + name + { get/set/init
        kind: 'property',
        re:   /^\s*(?:(?:public|private|protected|internal|static|virtual|override|abstract|new|required)\s+)+(?:[\w<>?\[\].,]+\s+)?(\w+)\s*\{(?:\s*(?:get|set|init))/gm,
    },
];

// ── Parser ────────────────────────────────────────────────────────────────────

export class CSharpParser implements IFileParser {
    parse(content: string): IndexedSymbol[] {
        const symbols: IndexedSymbol[] = [];
        const seen = new Set<string>();  // per-file deduplication

        for (const { kind, re } of PATTERNS) {
            re.lastIndex = 0;
            let m: RegExpExecArray | null;
            while ((m = re.exec(content)) !== null) {
                const name = m[1]?.trim();
                if (this.isValid(name)) {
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

    private isValid(name: string | undefined): name is string {
        return (
            name !== undefined       &&
            name.length > 0          &&
            name.length < 128        &&
            !CS_KEYWORDS.has(name.toLowerCase())
        );
    }
}
