import * as vscode from 'vscode';
import { ICommand } from '../models/ICommand';
import { ITokenCounterService } from '../models/ITokenCounterService';
import { Constants } from '../utils/Constants';

export class CountTokensCommand implements ICommand {
    readonly commandId = Constants.Commands.COUNT_TOKENS;

    constructor(private readonly tokenCounterService: ITokenCounterService) {}

    async execute(): Promise<void> {
        const text = await vscode.window.showInputBox({
            title:          'AI Context Optimizer',
            prompt:         'Paste your prompt here',
            placeHolder:    'Type or paste the text you want to analyse…',
            ignoreFocusOut: true,
        });

        if (text === undefined) { return; } // user cancelled

        if (text.trim() === '') {
            vscode.window.showWarningMessage(
                'AI Context Optimizer: Please enter some text to analyse.',
            );
            return;
        }

        try {
            const result = await this.tokenCounterService.countTokens(text);
            vscode.window.showInformationMessage(
                `AI Context Optimizer  |  Tokens: ${result.tokenCount}  ·  ` +
                `Words: ${result.wordCount}  ·  Characters: ${result.characterCount}`,
            );
        } catch (err) {
            vscode.window.showErrorMessage(
                `AI Context Optimizer: Token count failed — ${String(err)}`,
            );
        }
    }

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const disposable = vscode.commands.registerCommand(
            this.commandId,
            () => this.execute(),
        );
        context.subscriptions.push(disposable);
        return disposable;
    }
}
