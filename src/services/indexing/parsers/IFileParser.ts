import { IndexedSymbol } from '../../../models/indexing/IndexedSymbol';

/**
 * Strategy interface for language-specific file parsers.
 *
 * Each implementation extracts symbols from file content using
 * lightweight regex-based analysis (no external AST dependencies).
 * Implementations must be synchronous, stateless, and side-effect-free.
 */
export interface IFileParser {
    parse(content: string): IndexedSymbol[];
}
