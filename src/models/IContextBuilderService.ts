import * as vscode from 'vscode';
import { ContextBuildRequest } from './ContextBuildRequest';
import { ContextBuildResult } from './ContextBuildResult';

/** Phase label + 0–100 percentage, called at each pipeline transition. */
export type BuildProgressCallback = (phase: string, pct: number) => void;

export interface IContextBuilderService {
    /**
     * Scan the workspace, score files against the prompt, expand via the
     * dependency graph, and return an ordered context set within the
     * configured file-count and token budgets.
     * Pass a CancellationToken from withProgress to support user cancellation.
     */
    build(
        request: ContextBuildRequest,
        onProgress?: BuildProgressCallback,
        token?: vscode.CancellationToken,
    ): Promise<ContextBuildResult>;
}
