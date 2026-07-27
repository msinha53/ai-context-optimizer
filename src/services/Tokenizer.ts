import { ITokenizer } from '../models/ITokenizer';

/**
 * A lightweight, zero-dependency tokenizer based on whitespace splitting.
 * Suitable for approximate token-count estimates.  Replace with a tiktoken
 * implementation in a future sprint via the ITokenizer interface.
 */
export class SimpleTokenizer implements ITokenizer {
    tokenize(text: string): number {
        if (!text) { return 0; }
        return text.trim().split(/\s+/).length;
    }
}
