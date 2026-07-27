import { SupportedLanguage } from './IndexedFile';

/** Aggregated statistics for all files of a single language. */
export interface WorkspaceLanguageSummary {
    readonly language:    SupportedLanguage;
    readonly fileCount:   number;
    readonly totalLines:  number;
    readonly totalTokens: number;
}
