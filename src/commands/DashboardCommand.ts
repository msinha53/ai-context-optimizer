import * as vscode from 'vscode';
import { ICommand } from '../models/ICommand';
import { DashboardWebviewProvider } from '../providers/DashboardWebviewProvider';
import { Constants } from '../utils/Constants';

export class DashboardCommand implements ICommand {
    readonly commandId = Constants.Commands.DASHBOARD;

    constructor(private readonly dashboardProvider: DashboardWebviewProvider) {}

    async execute(): Promise<void> {
        try {
            this.dashboardProvider.show();
        } catch (err) {
            vscode.window.showErrorMessage(`Failed to open dashboard: ${String(err)}`);
        }
    }

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const disposable = vscode.commands.registerCommand(this.commandId, () => this.execute());
        context.subscriptions.push(disposable);
        return disposable;
    }
}
