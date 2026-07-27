import { IWorkspaceStatisticsService }            from '../../interfaces/indexing/IWorkspaceStatisticsService';
import { WorkspaceIndex }                          from '../../models/indexing/WorkspaceIndex';
import { WorkspaceStatistics, FileSummary }        from '../../models/indexing/WorkspaceStatistics';
import { WorkspaceLanguageSummary }                from '../../models/indexing/WorkspaceLanguageSummary';
import { SupportedLanguage }                       from '../../models/indexing/IndexedFile';

/**
 * Computes aggregate workspace statistics from a WorkspaceIndex.
 * Pure computation — no I/O, no side effects, no state mutation.
 */
export class WorkspaceStatisticsService implements IWorkspaceStatisticsService {
    compute(index: WorkspaceIndex): WorkspaceStatistics {
        const files = index.getFiles();
        if (files.length === 0) { return this.empty(); }

        let totalClasses    = 0;
        let totalInterfaces = 0;
        let totalFunctions  = 0;
        let totalMethods    = 0;
        let totalTokens     = 0;
        let totalSize       = 0;
        let totalLines      = 0;

        const langMap  = new Map<SupportedLanguage, { count: number; lines: number; tokens: number }>();
        const summaries: FileSummary[] = [];

        for (const f of files) {
            totalTokens += f.estimatedTokenCount;
            totalSize   += f.fileSizeBytes;
            totalLines  += f.lineCount;

            for (const sym of f.symbols) {
                switch (sym.kind) {
                    case 'class':         totalClasses++;    break;
                    case 'interface':     totalInterfaces++; break;
                    case 'function':
                    case 'arrowFunction': totalFunctions++;  break;
                    case 'method':        totalMethods++;    break;
                }
            }

            const entry = langMap.get(f.language) ?? { count: 0, lines: 0, tokens: 0 };
            entry.count++;
            entry.lines  += f.lineCount;
            entry.tokens += f.estimatedTokenCount;
            langMap.set(f.language, entry);

            summaries.push({
                relativePath:        f.relativePath,
                fileSizeBytes:       f.fileSizeBytes,
                lineCount:           f.lineCount,
                estimatedTokenCount: f.estimatedTokenCount,
            });
        }

        const byLanguage: WorkspaceLanguageSummary[] = [...langMap.entries()]
            .map(([language, v]) => ({
                language,
                fileCount:   v.count,
                totalLines:  v.lines,
                totalTokens: v.tokens,
            }))
            .sort((a, b) => b.fileCount - a.fileCount);

        summaries.sort((a, b) => b.fileSizeBytes - a.fileSizeBytes);
        const largest10   = summaries.slice(0, 10);
        const largestFile = largest10[0] ?? null;

        return {
            totalFiles:           files.length,
            byLanguage,
            totalClasses,
            totalInterfaces,
            totalFunctions,
            totalMethods,
            estimatedTotalTokens: totalTokens,
            largestFile,
            largest10Files:       largest10,
            averageFileSizeBytes: Math.round(totalSize  / files.length),
            averageLines:         Math.round(totalLines / files.length),
            generatedAt:          new Date().toISOString(),
        };
    }

    private empty(): WorkspaceStatistics {
        return {
            totalFiles: 0, byLanguage: [], totalClasses: 0, totalInterfaces: 0,
            totalFunctions: 0, totalMethods: 0, estimatedTotalTokens: 0,
            largestFile: null, largest10Files: [],
            averageFileSizeBytes: 0, averageLines: 0,
            generatedAt: new Date().toISOString(),
        };
    }
}
