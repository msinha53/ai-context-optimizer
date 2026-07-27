import * as vscode from 'vscode';

export interface ICommand {
    readonly commandId: string;
    execute(...args: unknown[]): Promise<void>;
    register(context: vscode.ExtensionContext): vscode.Disposable;
}
