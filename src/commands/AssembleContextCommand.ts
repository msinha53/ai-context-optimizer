import * as vscode from 'vscode';
import { ICommand }                  from '../models/ICommand';
import { Constants }                 from '../utils/Constants';
import { ILogger }                   from '../models/ILogger';
import { IDashboardStore }           from '../models/DashboardState';
import { IContextAssemblyService }   from '../interfaces/context/IContextAssemblyService';
import { IRelevanceEngine }          from '../interfaces/relevance/IRelevanceEngine';
import { IWorkspaceQueryService }    from '../interfaces/query/IWorkspaceQueryService';
import { ContextRequest }            from '../models/context/ContextRequest';
import { TokenBudget }               from '../models/context/ContextBudget';

export class AssembleContextCommand implements ICommand {

    readonly commandId = Constants.Commands.ASSEMBLE_CONTEXT;

    constructor(
        private readonly assemblyService:  IContextAssemblyService,
        private readonly relevanceEngine:  IRelevanceEngine,
        private readonly queryService:     IWorkspaceQueryService,
        private readonly dashboardStore:   IDashboardStore,
        private readonly logger:           ILogger,
    ) {}

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const d = vscode.commands.registerCommand(this.commandId, (...args: unknown[]) =>
            this.execute(...args)
        );
        context.subscriptions.push(d);
        return d;
    }

    async execute(...args: unknown[]): Promise<void> {
        const prompt = typeof args[0] === 'string' ? args[0].trim() : '';
        const budgetTokens = typeof args[1] === 'number' ? args[1] : TokenBudget.Budget16K;

        let resolvedPrompt = prompt;
        if (!resolvedPrompt) {
            const input = await vscode.window.showInputBox({
                title:          'AI Context Optimizer – Assemble Context',
                prompt:         'Describe your task (e.g. "Refactor auth service")',
                placeHolder:    'Refactor auth service',
                ignoreFocusOut: true,
            });
            resolvedPrompt = input?.trim() ?? '';
        }

        if (!resolvedPrompt) { return; }

        if (!this.queryService.isIndexAvailable()) {
            vscode.window.showWarningMessage(
                'AI Context Optimizer: Please build the semantic index first.'
            );
            return;
        }

        this.logger.info(`[AssembleContextCommand] Assembling context for: "${resolvedPrompt}"`);

        try {
            // 1. Build relevance context + score all indexed files
            const relevanceContext = this.relevanceEngine.buildContext(resolvedPrompt);
            const allFiles         = this.queryService.getFiles();
            const candidates       = allFiles.map(f => ({ file: f }));
            const ranked           = this.relevanceEngine.score(relevanceContext, candidates);

            // 2. Resolve budget
            const budget = this.assemblyService.createBudget(budgetTokens);

            // 3. Build the request
            const request: ContextRequest = {
                prompt:           resolvedPrompt,
                rankedCandidates: ranked,
                budget,
                options:          this.assemblyService.getDefaultOptions(),
                indexVersion:     null,
                graphVersion:     null,
            };

            // 4. Assemble
            const pkg = this.assemblyService.assemble(request);

            // 5. Surface result in dashboard
            const summary = pkg.summary;
            this.dashboardStore.recordContextPackage({
                filesSelected:      summary.totalFilesIncluded,
                filesExcluded:      summary.totalFilesExcluded,
                coveragePct:        summary.coveragePct,
                qualityScore:       summary.qualityScore,
                estimatedTokens:    summary.estimatedTotalTokens,
                tokenBudget:        pkg.budget.maxTokens,
                tokenBudgetUsedPct: summary.tokenBudgetUsedPct,
                topExcluded:        summary.excludedFiles.slice(0, 5).map(ef => ({
                    relativePath: ef.relativePath,
                    reason:       ef.reason,
                })),
                assembledAt:        pkg.assembledAt,
                elapsedMs:          pkg.elapsedMs,
            });

            vscode.window.showInformationMessage(
                `AI Context Optimizer: assembled ${summary.totalFilesIncluded} files ` +
                `(~${summary.estimatedTotalTokens.toLocaleString()} tokens, ` +
                `${summary.tokenBudgetUsedPct}% of budget) in ${pkg.elapsedMs}ms.`
            );

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.error(`[AssembleContextCommand] Failed: ${msg}`);
            vscode.window.showErrorMessage(`AI Context Optimizer: context assembly failed — ${msg}`);
        }
    }
}
