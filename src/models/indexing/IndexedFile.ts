import { IndexedSymbol } from './IndexedSymbol';

export type SupportedLanguage =
    | 'csharp'
    | 'typescript'
    | 'javascript'
    | 'json'
    | 'markdown'
    | 'yaml'
    | 'unknown';

/** Complete metadata and symbol inventory for a single indexed workspace file. */
export interface IndexedFile {
    readonly fileName:            string;
    readonly relativePath:        string;
    readonly absolutePath:        string;
    readonly extension:           string;
    readonly language:            SupportedLanguage;
    readonly fileSizeBytes:       number;
    readonly createdAt:           string;            // ISO 8601
    readonly modifiedAt:          string;            // ISO 8601
    readonly lineCount:           number;
    readonly charCount:           number;
    readonly estimatedTokenCount: number;
    readonly symbols:             IndexedSymbol[];
    readonly indexedAt:           string;            // ISO 8601
    /** Set when the file could not be read or parsed. */
    readonly indexError?:         string;
}
