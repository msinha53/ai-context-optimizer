import * as vscode              from 'vscode';
import { ICommand }             from '../models/ICommand';
import { Constants }            from '../utils/Constants';
import { ILogger }              from '../models/ILogger';
import { CopilotResultStore }  from '../services/copilot/CopilotResultStore';

/**
 * AI Context Optimizer: Preview Copilot Prompt
 *
 * Opens the last generated Copilot prompt in a read-only Markdown document.
 * Does NOT modify the prompt in any way.
 */
export class PreviewCopilotPromptCommand implements ICommand {

    readonly commandId = Constants.Commands.PREVIEW_COPILOT_PROMPT;

    constructor(
        private readonly _store:  CopilotResultStore,
        private readonly _logger: ILogger,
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
            const doc = await vscode.workspace.openTextDocument({
                content:  result.fullPrompt,
                language: 'markdown',
            });
            await vscode.window.showTextDocument(doc, { preview: true, preserveFocus: false });
            this._logger.info('[PreviewCopilotPromptCommand] Prompt preview opened.');
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this._logger.error(`[PreviewCopilotPromptCommand] Failed to open preview: ${msg}`);
            vscode.window.showErrorMessage(`AI Context Optimizer: Could not open prompt preview — ${msg}`);
        }
    }
}
