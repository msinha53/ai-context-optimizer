import { IFileParser }    from './IFileParser';
import { IndexedSymbol } from '../../../models/indexing/IndexedSymbol';

// Matches root-level YAML keys: a line that starts at column 0 with a
// word character or hyphen, followed by an optional space and a colon.
// e.g. `name:`, `on:`, `my-key:`, `dependencies:`
const ROOT_KEY_RE = /^([\w-]+)\s*:/gm;

/** Extracts root-level keys from YAML files using lightweight regex parsing. */
export class YamlParser implements IFileParser {
    parse(content: string): IndexedSymbol[] {
        const symbols: IndexedSymbol[] = [];
        const seen = new Set<string>();
        ROOT_KEY_RE.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = ROOT_KEY_RE.exec(content)) !== null) {
            const name = m[1]?.trim();
            if (name && name.length > 0 && name.length < 128 && !seen.has(name)) {
                seen.add(name);
                symbols.push({ name, kind: 'rootKey' });
            }
        }
        return symbols;
    }
}
