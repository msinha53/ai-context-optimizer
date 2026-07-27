import { WorkspaceLanguageSummary } from './WorkspaceLanguageSummary';

/** Lightweight summary used in the largest-files list. */
export interface FileSummary {
    readonly relativePath:        string;
    readonly fileSizeBytes:       number;
    readonly lineCount:           number;
    readonly estimatedTokenCount: number;
}

/** Workspace-wide aggregate statistics derived from a WorkspaceIndex. */
export interface WorkspaceStatistics {
    readonly totalFiles:              number;
    readonly byLanguage:              WorkspaceLanguageSummary[];
    readonly totalClasses:            number;
    readonly totalInterfaces:         number;
    /** Includes named functions and arrow functions (not methods). */
    readonly totalFunctions:          number;
    /** Class/instance methods only. */
    readonly totalMethods:            number;
    readonly estimatedTotalTokens:    number;
    readonly largestFile:             FileSummary | null;
    readonly largest10Files:          FileSummary[];
    readonly averageFileSizeBytes:    number;
    readonly averageLines:            number;
    readonly generatedAt:             string;  // ISO 8601
}
