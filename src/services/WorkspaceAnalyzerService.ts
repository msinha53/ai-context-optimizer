import * as vscode from 'vscode';
import * as path from 'path';
import { IWorkspaceAnalyzerService, AnalysisProgressCallback } from '../models/IWorkspaceAnalyzerService';
import { WorkspaceAnalysisResult, WorkspaceFileInfo } from '../models/WorkspaceAnalysisResult';
import { ITokenCounterService } from '../models/ITokenCounterService';
import { ILogger } from '../models/ILogger';
import {
    EXCLUDE_GLOB,
    MAX_SCAN_FILES,
    MAX_READ_BYTES,
    BATCH_SIZE,
    BINARY_EXTENSIONS,
    LANGUAGE_MAP,
} from '../utils/WorkspaceUtils';

// ── Service ───────────────────────────────────────────────────────────────────

export class WorkspaceAnalyzerService implements IWorkspaceAnalyzerService {
    constructor(
        private readonly tokenCounter: ITokenCounterService,
        private readonly logger: ILogger,
    ) {}

    async analyze(
        onProgress?: AnalysisProgressCallback,
        token?: vscode.CancellationToken,
    ): Promise<WorkspaceAnalysisResult> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders?.length) {
            return this.emptyResult('<no workspace>');
        }

        const root = workspaceFolders[0];
        const workspacePath = root.uri.fsPath;
        const workspaceName = root.name;

        // ── 1. Discover files ────────────────────────────────────────────────
        const fileUris = await vscode.workspace.findFiles('**/*', EXCLUDE_GLOB, MAX_SCAN_FILES);
        const total = fileUris.length;
        this.logger.info(`WorkspaceAnalyzerService: found ${total} files to scan`);

        // ── 2. Process files in parallel batches ─────────────────────────────
        const allFiles: WorkspaceFileInfo[] = [];
        const uniqueDirs = new Set<string>();
        const filesByLanguage: Record<string, number> = {};
        const tokensByLanguage: Record<string, number> = {};
        let totalTokens = 0;
        let totalSizeInBytes = 0;
        let totalLines = 0;

        for (let i = 0; i < total; i += BATCH_SIZE) {
            if (token?.isCancellationRequested) {
                this.logger.info('WorkspaceAnalyzerService: analysis cancelled by user.');
                throw new vscode.CancellationError();
            }

            const batch = fileUris.slice(i, Math.min(i + BATCH_SIZE, total));

            const results = await Promise.all(
                batch.map(uri => this.processFile(uri, workspacePath))
            );

            for (const info of results) {
                if (!info) { continue; }

                allFiles.push(info);
                this.collectAncestorDirs(info.absolutePath, workspacePath, uniqueDirs);

                filesByLanguage[info.language] = (filesByLanguage[info.language] ?? 0) + 1;
                tokensByLanguage[info.language] = (tokensByLanguage[info.language] ?? 0) + info.tokenCount;
                totalTokens      += info.tokenCount;
                totalSizeInBytes += info.sizeInBytes;
                totalLines       += info.lineCount;
            }

            onProgress?.(Math.min(i + BATCH_SIZE, total), total);
        }

        // ── 3. Derive sorted lists ────────────────────────────────────────────
        const largestFiles = [...allFiles]
            .sort((a, b) => b.sizeInBytes - a.sizeInBytes)
            .slice(0, 10);

        const mostTokenFiles = [...allFiles]
            .filter(f => f.tokenCount > 0)
            .sort((a, b) => b.tokenCount - a.tokenCount)
            .slice(0, 10);

        this.logger.info(
            `WorkspaceAnalyzerService: scan complete — ` +
            `${total} files, ${uniqueDirs.size} folders, ` +
            `${totalTokens.toLocaleString()} tokens`,
        );

        return {
            workspaceName,
            workspacePath,
            totalFiles:       total,
            totalFolders:     uniqueDirs.size,
            totalTokens,
            totalSizeInBytes,
            totalLines,
            filesByLanguage,
            tokensByLanguage,
            largestFiles,
            mostTokenFiles,
            allFiles,
            analysisTimestamp: new Date().toISOString(),
        };
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private async processFile(
        uri: vscode.Uri,
        workspacePath: string
    ): Promise<WorkspaceFileInfo | null> {
        const fsPath   = uri.fsPath;
        const ext      = path.extname(fsPath).toLowerCase();       // e.g. ".ts"
        const isBinary = BINARY_EXTENSIONS.has(ext);
        const language = LANGUAGE_MAP[ext] ?? 'Other';

        let sizeInBytes = 0;
        let tokenCount  = 0;
        let lineCount   = 0;

        try {
            const stat = await vscode.workspace.fs.stat(uri);
            sizeInBytes = stat.size;

            if (!isBinary && stat.size > 0 && stat.size <= MAX_READ_BYTES) {
                const bytes   = await vscode.workspace.fs.readFile(uri);
                const content = Buffer.from(bytes).toString('utf-8');
                lineCount     = content.split('\n').length;
                const result  = await this.tokenCounter.countTokens(content);
                tokenCount    = result.tokenCount;
            }
        } catch {
            // File is locked, inaccessible, or non-decodable — contribute size only
            this.logger.debug(`WorkspaceAnalyzerService: skipped unreadable file ${fsPath}`);
        }

        return {
            relativePath: path.relative(workspacePath, fsPath).replace(/\\/g, '/'),
            absolutePath: fsPath,
            language,
            sizeInBytes,
            tokenCount,
            lineCount,
        };
    }

    /**
     * Adds all ancestor directories between filePath and workspacePath
     * (exclusive of workspacePath itself) to the accumulator set.
     * Used to derive an accurate folder count.
     */
    private collectAncestorDirs(
        filePath: string,
        workspacePath: string,
        accumulator: Set<string>
    ): void {
        let dir = path.dirname(filePath);
        while (dir.length > workspacePath.length) {
            accumulator.add(dir);
            const parent = path.dirname(dir);
            if (parent === dir) { break; }
            dir = parent;
        }
    }

    private emptyResult(workspaceName: string): WorkspaceAnalysisResult {
        return {
            workspaceName,
            workspacePath: '',
            totalFiles: 0, totalFolders: 0,
            totalTokens: 0, totalSizeInBytes: 0, totalLines: 0,
            filesByLanguage: {}, tokensByLanguage: {},
            largestFiles: [], mostTokenFiles: [], allFiles: [],
            analysisTimestamp: new Date().toISOString(),
        };
    }
}
