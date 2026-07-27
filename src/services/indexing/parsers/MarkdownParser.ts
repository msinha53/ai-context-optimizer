import { IFileParser }    from './IFileParser';
import { IndexedSymbol } from '../../../models/indexing/IndexedSymbol';

// Matches ATX-style headings: # through ###### followed by heading text.
// The trailing `(?:\s+#+)?` strips optional closing hashes (e.g. `## Title ##`).
const HEADING_RE = /^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/gm;

/** Extracts ATX-style Markdown headings as symbols. */
export class MarkdownParser implements IFileParser {
    parse(content: string): IndexedSymbol[] {
        const symbols: IndexedSymbol[] = [];
        HEADING_RE.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = HEADING_RE.exec(content)) !== null) {
            const name = m[2]?.trim();
            if (name && name.length > 0 && name.length < 256) {
                symbols.push({ name, kind: 'heading' });
            }
        }
        return symbols;
    }
}
