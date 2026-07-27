import * as vscode from 'vscode';
import { Constants }          from '../utils/Constants';
import { ConfigManager }      from '../utils/ConfigManager';
import { CopilotPromptStyle } from '../models/copilot/CopilotPromptStyle';
import {
    GenerateCopilotPromptCommand,
    STYLE_ITEMS,
} from './GenerateCopilotPromptCommand';

/**
 * AI Context Optimizer: Generate Copilot Prompt (Advanced)
 *
 * Extends the standard one-click workflow with an interactive prompt style
 * picker before the pipeline runs.  All prerequisite handling, pipeline
 * execution, clipboard copy, and Copilot Chat launch are identical to the
 * base command — only the style-resolution step differs.
 *
 * Suitable for power users who want to override the configured default style
 * on a per-prompt basis without changing the extension setting.
 */
export class GenerateCopilotPromptAdvancedCommand extends GenerateCopilotPromptCommand {

    override readonly commandId = Constants.Commands.GENERATE_COPILOT_PROMPT_ADVANCED;

    /**
     * Presents the prompt style QuickPick to the user and returns their
     * selection, or `undefined` when the user dismisses the picker.
     */
    protected override async _resolveStyle(): Promise<CopilotPromptStyle | undefined> {
        const configured  = ConfigManager.copilotDefaultPromptStyle() as CopilotPromptStyle;
        const defaultItem = STYLE_ITEMS.find(i => i.style === configured) ?? STYLE_ITEMS[0];

        const picked = await vscode.window.showQuickPick(
            STYLE_ITEMS.map(i => ({ ...i, picked: i === defaultItem })),
            {
                title:              'Generate Copilot Prompt (Advanced) — Select Style',
                placeHolder:        'Choose how to format the generated Copilot prompt',
                matchOnDescription: true,
            }
        );
        return picked?.style;
    }
}
