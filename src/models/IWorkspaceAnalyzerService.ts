import * as vscode from 'vscode';
import { WorkspaceAnalysisResult } from './WorkspaceAnalysisResult';

/** Called after each batch; processed and total are file counts. */
export type AnalysisProgressCallback = (processed: number, total: number) => void;

export interface IWorkspaceAnalyzerService {
    /**
     * Scan the workspace and return aggregated statistics.
     * Pass a CancellationToken from withProgress to support user cancellation.
     */
    analyze(
        onProgress?: AnalysisProgressCallback,
        token?: vscode.CancellationToken,
    ): Promise<WorkspaceAnalysisResult>;
}
