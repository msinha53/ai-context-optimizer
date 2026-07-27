import * as vscode              from 'vscode';
import { ICommand }             from '../models/ICommand';
import { Constants }            from '../utils/Constants';
import { ILogger }              from '../models/ILogger';
import { IDashboardStore }      from '../models/DashboardState';
import { CopilotResultStore }  from '../services/copilot/CopilotResultStore';

/**
 * AI Context Optimizer: Copy Copilot Prompt
 *
 * Copies the last generated Copilot prompt to the clipboard using the
 * VS Code clipboard API.  Never modifies the prompt.
 */
export class CopyCopilotPromptCommand implements ICommand {

    readonly commandId = Constants.Commands.COPY_COPILOT_PROMPT;

    constructor(
        private readonly _store:     CopilotResultStore,
        private readonly _dashboard: IDashboardStore,
        private readonly _logger:    ILogger,
    ) {}

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const d = vscode.commands.registerCommand(this.commandId, () => this.execute());
        context.subscriptions.push(d);
        return d;
    }

    async execute(): Promise<void> {
        const result = this._store.getResult();
        if (!result) {
            vscode.window.showWarningMessage(
                'AI Context Optimizer: No Copilot prompt available. Run "Generate Copilot Prompt" first.'
            );
            return;
        }

        try {
            await vscode.env.clipboard.writeText(result.fullPrompt);
            this._store.markCopied();

            // Update dashboard with copy status
            const wf = this._store.getWorkflow();
            this._dashboard.updateCopilotWorkflow({
                copied:      true,
                exportFormat: wf.exportFormat,
            });

            this._logger.info('[CopyCopilotPromptCommand] Prompt copied to clipboard.');
            vscode.window.showInformationMessage(
                `AI Context Optimizer: Copilot prompt copied to clipboard (~${result.statistics.estimatedTokens.toLocaleString()} tokens).`
            );
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this._logger.error(`[CopyCopilotPromptCommand] Failed to copy: ${msg}`);
            vscode.window.showErrorMessage(`AI Context Optimizer: Could not copy prompt — ${msg}`);
        }
    }
}
