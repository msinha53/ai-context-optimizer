/**
 * Tokenization abstraction.
 * Swap SimpleTokenizer for a tiktoken-based implementation in a future
 * sprint without changing any service code.
 */
export interface ITokenizer {
    tokenize(text: string): number;
}
