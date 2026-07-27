import * as vscode from 'vscode';
import { ILogger } from '../models/ILogger';

export class Logger implements ILogger {
    private readonly outputChannel: vscode.OutputChannel;

    constructor(channelName: string) {
        this.outputChannel = vscode.window.createOutputChannel(channelName);
    }

    debug(message: string): void { this.log('DEBUG', message); }
    info(message: string): void  { this.log('INFO',  message); }
    warn(message: string): void  { this.log('WARN',  message); }

    error(message: string, error?: unknown): void {
        let detail = '';
        if (error instanceof Error) {
            detail = ` — ${error.message}`;
            if (error.stack) { detail += `\n${error.stack}`; }
        } else if (error !== undefined) {
            detail = ` — ${String(error)}`;
        }
        this.log('ERROR', `${message}${detail}`);
    }

    show(): void    { this.outputChannel.show(); }
    dispose(): void { this.outputChannel.dispose(); }

    private log(level: string, message: string): void {
        const ts = new Date().toISOString();
        this.outputChannel.appendLine(`[${ts}] [${level}] ${message}`);
    }
}
