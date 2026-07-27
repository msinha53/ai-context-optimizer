import * as vscode                    from 'vscode';
import * as path                      from 'path';
import * as fs                        from 'fs';
import { ICommand }                   from '../models/ICommand';
import { Constants }                  from '../utils/Constants';
import { ILogger }                    from '../models/ILogger';
import { IDashboardStore }            from '../models/DashboardState';
import { ICopilotIntegrationService } from '../interfaces/copilot/ICopilotIntegrationService';
import { CopilotResultStore }         from '../services/copilot/CopilotResultStore';
import { ConfigManager }              from '../utils/ConfigManager';

const FORMAT_FILTERS: Record<string, { filters: vscode.SaveDialogOptions['filters']; ext: string }> = {
    markdown:  { filters: { 'Markdown': ['md'] },   ext: 'md'  },
    json:      { filters: { 'JSON':     ['json'] },  ext: 'json' },
    plaintext: { filters: { 'Text':     ['txt'] },   ext: 'txt'  },
};

/**
 * AI Context Optimizer: Export Copilot Prompt
 *
 * Exports the last generated Copilot prompt in the selected format
 * (Markdown, JSON, or Plain Text) to a user-chosen file path.
 */
export class ExportCopilotPromptCommand implements ICommand {

    readonly commandId = Constants.Commands.EXPORT_COPILOT_PROMPT;

    constructor(
        private readonly _store:     CopilotResultStore,
        private readonly _copilot:   ICopilotIntegrationService,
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

        // ── Select export format ───────────────────────────────────────────────
        const defaultFmt = ConfigManager.copilotDefaultExportFormat();
        const formatItems = [
            { label: 'Markdown',   description: '.md — formatted report with metadata',  format: 'markdown' },
            { label: 'JSON',       description: '.json — structured data with all fields', format: 'json' },
            { label: 'Plain Text', description: '.txt — no Markdown formatting',           format: 'plaintext' },
        ];
        const formatPick = await vscode.window.showQuickPick(
            formatItems.map(i => ({ ...i, picked: i.format === defaultFmt })),
            { title: 'Export Copilot Prompt — Select Format' }
        );
        if (!formatPick) { return; }
        const format = formatPick.format;

        // ── Save dialog ────────────────────────────────────────────────────────
        const fmtInfo = FORMAT_FILTERS[format] ?? FORMAT_FILTERS['markdown'];
        const saveUri = await vscode.window.showSaveDialog({
            title:              'Export Copilot Prompt',
            defaultUri:         vscode.Uri.file(path.join(
                vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '',
                `copilot-prompt.${fmtInfo.ext}`
            )),
            filters:            fmtInfo.filters,
            saveLabel:          'Export',
        });
        if (!saveUri) { return; }

        try {
            const exported = this._copilot.exportResult(result, format);
            fs.writeFileSync(saveUri.fsPath, exported, 'utf8');

            this._store.markExported(format);

            // Update dashboard with export status
            const wf = this._store.getWorkflow();
            this._dashboard.updateCopilotWorkflow({
                copied:       wf.promptCopied,
                exportFormat: format,
            });

            this._logger.info(`[ExportCopilotPromptCommand] Prompt exported — format: ${format}, path: ${saveUri.fsPath}`);
            const open = await vscode.window.showInformationMessage(
                `AI Context Optimizer: Prompt exported to ${path.basename(saveUri.fsPath)}.`,
                'Open File'
            );
            if (open === 'Open File') {
                const doc = await vscode.workspace.openTextDocument(saveUri);
                await vscode.window.showTextDocument(doc);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this._logger.error(`[ExportCopilotPromptCommand] Failed: ${msg}`);
            vscode.window.showErrorMessage(`AI Context Optimizer: Export failed — ${msg}`);
        }
    }
}
