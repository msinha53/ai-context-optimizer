import * as vscode from 'vscode';
import { ICommand }                    from '../models/ICommand';
import { Constants }                   from '../utils/Constants';
import { IDependencyGraphService }     from '../interfaces/dependency/IDependencyGraphService';
import { IDependencyQueryService }     from '../interfaces/dependency/query/IDependencyQueryService';
import { IDashboardStore,
         DependencyGraphSummary }      from '../models/DashboardState';
import { ILogger }                     from '../models/ILogger';

export class BuildDependencyGraphCommand implements ICommand {
    readonly commandId = Constants.Commands.BUILD_DEPENDENCY_GRAPH;

    constructor(
        private readonly graphService:  IDependencyGraphService,
        private readonly queryService:  IDependencyQueryService,
        private readonly dashboard:     IDashboardStore,
        private readonly logger:        ILogger,
    ) {}

    async execute(): Promise<void> {
        await vscode.window.withProgress(
            {
                location:    vscode.ProgressLocation.Notification,
                title:       'AI Context Optimizer: Building dependency graph\u2026',
                cancellable: false,
            },
            async () => {
                try {
                    await this.graphService.rebuildGraph();
                    const stats = this.graphService.getStatistics();
                    if (!stats) { return; }

                    // Query-layer topology stats (cached after first call)
                    const queryStats = this.queryService.getQueryStatistics();

                    const top = stats.topConnectedNodes[0];
                    const summary: DependencyGraphSummary = {
                        totalNodes:                 stats.totalNodes,
                        totalEdges:                 stats.totalEdges,
                        totalClasses:               stats.totalClasses,
                        totalInterfaces:            stats.totalInterfaces,
                        totalNamespaces:            stats.totalNamespaces,
                        totalFiles:                 stats.totalFiles,
                        totalConfigFiles:           stats.totalConfigFiles,
                        averageDependenciesPerNode: stats.averageDependenciesPerNode,
                        graphDepth:                 queryStats.maximumGraphDepth,
                        cycleCount:                 queryStats.totalCycles,
                        isolatedNodeCount:          queryStats.isolatedNodeCount,
                        mostConnected: top
                            ? {
                                label:        top.label,
                                type:         top.type,
                                relativePath: top.relativePath,
                                totalEdges:   top.totalEdges,
                              }
                            : null,
                        builtAt:   stats.builtAt,
                        elapsedMs: stats.elapsedMs,
                    };

                    this.dashboard.recordDependencyGraph(summary);

                    vscode.window.showInformationMessage(
                        `Dependency graph built: ${stats.totalNodes} nodes \u00b7 ` +
                        `${stats.totalEdges} edges \u00b7 ` +
                        `depth ${queryStats.maximumGraphDepth} \u00b7 ` +
                        `${queryStats.totalCycles} cycle(s)`,
                    );
                } catch (err) {
                    this.logger.error(
                        `[BuildDependencyGraphCommand] ${String(err)}`,
                        err instanceof Error ? err : undefined,
                    );
                    vscode.window.showErrorMessage(
                        `AI Context Optimizer: Dependency graph failed \u2014 ${String(err)}`,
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
