import * as vscode from 'vscode';
import { ICommand }                       from '../models/ICommand';
import { Constants }                      from '../utils/Constants';
import { IWorkspaceIndexerService }       from '../interfaces/indexing/IWorkspaceIndexerService';
import { IWorkspaceQueryService }         from '../interfaces/query/IWorkspaceQueryService';
import { IDashboardStore, SemanticIndexSummary } from '../models/DashboardState';
import { ILogger }                        from '../models/ILogger';

export class IndexWorkspaceCommand implements ICommand {
    readonly commandId = Constants.Commands.INDEX_WORKSPACE;

    constructor(
        private readonly indexer:       IWorkspaceIndexerService,
        private readonly queryService:  IWorkspaceQueryService,
        private readonly dashboard:     IDashboardStore,
        private readonly logger:        ILogger,
    ) {}

    async execute(): Promise<void> {
        await vscode.window.withProgress(
            {
                location:    vscode.ProgressLocation.Notification,
                title:       'AI Context Optimizer: Building semantic index\u2026',
                cancellable: false,
            },
            async () => {
                try {
                    const index   = await this.indexer.rebuildIndex();
                    const summary = this.queryService.getWorkspaceSummary();

                    const dashboardSummary: SemanticIndexSummary = {
                        totalFiles:           summary.totalFiles,
                        totalClasses:         summary.totalClasses,
                        totalInterfaces:      summary.totalInterfaces,
                        totalFunctions:       summary.totalFunctions,
                        totalMethods:         summary.totalMethods,
                        estimatedTotalTokens: summary.estimatedTotalTokens,
                        builtAt:              index.builtAt,
                        elapsedMs:            index.elapsedMs,
                        largestFile: summary.largestFile
                            ? {
                                relativePath:        summary.largestFile.relativePath,
                                fileSizeBytes:        summary.largestFile.fileSizeBytes,
                                lineCount:            summary.largestFile.lineCount,
                                estimatedTokenCount:  summary.largestFile.estimatedTokenCount,
                              }
                            : null,
                        byLanguage: summary.byLanguage.map(l => ({
                            language:    l.language,
                            fileCount:   l.fileCount,
                            totalLines:  l.totalLines,
                            totalTokens: l.totalTokens,
                        })),
                    };

                    this.dashboard.recordSemanticIndex(dashboardSummary);

                    vscode.window.showInformationMessage(
                        `Semantic index built: ${summary.totalFiles} files \u00b7 ` +
                        `${summary.totalClasses} classes \u00b7 ` +
                        `${summary.totalInterfaces} interfaces \u00b7 ` +
                        `${summary.totalFunctions} functions`,
                    );
                } catch (err) {
                    this.logger.error(
                        `[IndexWorkspaceCommand] ${String(err)}`,
                        err instanceof Error ? err : undefined,
                    );
                    vscode.window.showErrorMessage(
                        `AI Context Optimizer: Semantic index failed \u2014 ${String(err)}`,
                    );
                }
            },
        );
    }

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const d = vscode.commands.registerCommand(this.commandId, () => this.execute());
        context.subscriptions.push(d);
        return d;
    }
}
