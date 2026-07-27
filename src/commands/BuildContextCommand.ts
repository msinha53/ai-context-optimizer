import * as vscode from 'vscode';
import { ICommand } from '../models/ICommand';
import { IContextBuilderService, BuildProgressCallback } from '../models/IContextBuilderService';
import { IDashboardStore } from '../models/DashboardState';
import { defaultContextBuildRequest } from '../models/ContextBuildRequest';
import { Constants } from '../utils/Constants';
import { ILogger } from '../models/ILogger';

export class BuildContextCommand implements ICommand {
    readonly commandId = Constants.Commands.BUILD_CONTEXT;

    constructor(
        private readonly contextBuilder: IContextBuilderService,
        private readonly dashboardStore: IDashboardStore,
        private readonly logger: ILogger,
    ) {}

    async execute(prompt?: string): Promise<void> {
        let resolvedPrompt = prompt?.trim();

        if (!resolvedPrompt) {
            const input = await vscode.window.showInputBox({
                title:          'AI Context Optimizer – Build Context',
                prompt:         'Describe your task (e.g. "Fix SignalR timeout")',
                placeHolder:    'Fix SignalR timeout',
                ignoreFocusOut: true,
            });
            resolvedPrompt = input?.trim();
        }

        if (!resolvedPrompt) { return; }

        let result: Awaited<ReturnType<IContextBuilderService['build']>> | undefined;

        try {
            result = await vscode.window.withProgress(
                {
                    location:    vscode.ProgressLocation.Notification,
                    title:       'AI Context Optimizer: building context…',
                    cancellable: true,
                },
                async (progress, token) => {
                    const onProgress: BuildProgressCallback = (phase, pct) =>
                        progress.report({ message: `${phase} (${pct}%)` });
                    return this.contextBuilder.build(
                        defaultContextBuildRequest(resolvedPrompt!),
                        onProgress,
                        token,
                    );
                },
            );
        } catch (err) {
            if (err instanceof vscode.CancellationError) {
                vscode.window.showInformationMessage('Context build cancelled.');
                return;
            }
            this.logger.error(`BuildContextCommand: ${String(err)}`, err instanceof Error ? err : undefined);
            vscode.window.showErrorMessage(`Context build failed: ${String(err)}`);
            return;
        }

        this.dashboardStore.recordContextBuild(result);

        const count  = result.selectedFiles.length;
        const tokens = result.totalTokens.toLocaleString();
        const msg    = `Context built: ${count} relevant file(s), ~${tokens} tokens`;

        const action = await vscode.window.showInformationMessage(msg, 'Open Dashboard');
        if (action === 'Open Dashboard') {
            vscode.commands.executeCommand(Constants.Commands.DASHBOARD);
        }
    }

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const disposable = vscode.commands.registerCommand(
            this.commandId,
            (prompt?: string) => this.execute(prompt),
        );
        context.subscriptions.push(disposable);
        return disposable;
    }
}
