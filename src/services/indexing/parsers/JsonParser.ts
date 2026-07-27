import { IFileParser }    from './IFileParser';
import { IndexedSymbol } from '../../../models/indexing/IndexedSymbol';

/**
 * Extracts the top-level keys from a JSON file.
 * Returns an empty array for arrays, non-objects, and malformed JSON.
 */
export class JsonParser implements IFileParser {
    parse(content: string): IndexedSymbol[] {
        try {
            const parsed = JSON.parse(content);
            if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
                return [];
            }
            return Object.keys(parsed).map((key): IndexedSymbol => ({
                name: key,
                kind: 'topLevelKey',
            }));
        } catch {
            // Malformed JSON — swallow the error and return no symbols
            return [];
        }
    }
}
