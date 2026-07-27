import * as vscode from 'vscode';
import { ICommand } from '../models/ICommand';
import { IWorkspaceAnalyzerService } from '../models/IWorkspaceAnalyzerService';
import { IDashboardStore } from '../models/DashboardState';
import { Constants } from '../utils/Constants';
import { ILogger } from '../models/ILogger';

export class AnalyzeWorkspaceCommand implements ICommand {
    readonly commandId = Constants.Commands.ANALYZE_WORKSPACE;

    constructor(
        private readonly workspaceAnalyzerService: IWorkspaceAnalyzerService,
        private readonly dashboardStore: IDashboardStore,
        private readonly logger: ILogger
    ) {}

    async execute(): Promise<void> {
        if (!vscode.workspace.workspaceFolders?.length) {
            vscode.window.showWarningMessage('AI Context Optimizer: No workspace folder is open.');
            return;
        }

        let result: Awaited<ReturnType<IWorkspaceAnalyzerService['analyze']>> | undefined;

        try {
            result = await vscode.window.withProgress(
                {
                    location: vscode.ProgressLocation.Notification,
                    title:    'AI Context Optimizer: Scanning workspace…',
                    cancellable: true,
                },
                async (progress, token) => {
                    return this.workspaceAnalyzerService.analyze(
                        (processed, total) => {
                            const pct = total > 0 ? Math.round((processed / total) * 100) : 0;
                            progress.report({ message: `${processed} / ${total} files (${pct}%)`, increment: 0 });
                        },
                        token,
                    );
                }
            );
        } catch (err) {
            if (err instanceof vscode.CancellationError) {
                vscode.window.showInformationMessage('Workspace scan cancelled.');
                return;
            }
            this.logger.error(`AnalyzeWorkspaceCommand: ${String(err)}`, err instanceof Error ? err : undefined);
            vscode.window.showErrorMessage(`Workspace scan failed: ${String(err)}`);
            return;
        }

        if (!result) { return; }

        this.dashboardStore.recordWorkspaceAnalysis(result);
        this.logger.info(
            `Workspace analysis complete — ${result.totalFiles} files, ` +
            `${result.totalFolders} folders, ${result.totalTokens.toLocaleString()} tokens.`
        );

        const topLang = Object.entries(result.filesByLanguage)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([lang, n]) => `${lang} (${n})`)
            .join(', ');

        const action = await vscode.window.showInformationMessage(
            `Workspace scanned  ·  ${result.totalFiles} files  ·  ` +
            `${result.totalFolders} folders  ·  ${result.totalTokens.toLocaleString()} tokens` +
            (topLang ? `  ·  ${topLang}` : ''),
            'Open Dashboard'
        );

        if (action === 'Open Dashboard') {
            await vscode.commands.executeCommand(Constants.Commands.DASHBOARD);
        }
    }

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const disposable = vscode.commands.registerCommand(this.commandId, () => this.execute());
        context.subscriptions.push(disposable);
        return disposable;
    }
}
