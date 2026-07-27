import * as vscode from 'vscode';
import { ICommand }                from '../models/ICommand';
import { Constants }               from '../utils/Constants';
import { ILogger }                 from '../models/ILogger';
import { IDashboardStore }         from '../models/DashboardState';
import { ICandidateAggregator }    from '../interfaces/candidates/ICandidateAggregator';
import { IRelevanceScorerService } from '../models/IRelevanceScorerService';
import { IWorkspaceQueryService }  from '../interfaces/query/IWorkspaceQueryService';
import { defaultCandidateRequest } from '../models/candidates/CandidateRequest';

export class RunCandidatePipelineCommand implements ICommand {

    readonly commandId = Constants.Commands.RUN_CANDIDATE_PIPELINE;

    constructor(
        private readonly aggregator:        ICandidateAggregator,
        private readonly keywordExtractor:  IRelevanceScorerService,
        private readonly queryService:      IWorkspaceQueryService,
        private readonly dashboardStore:    IDashboardStore,
        private readonly logger:            ILogger,
    ) {}

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const d = vscode.commands.registerCommand(this.commandId, (...args: unknown[]) =>
            this.execute(...args)
        );
        context.subscriptions.push(d);
        return d;
    }

    async execute(...args: unknown[]): Promise<void> {
        let prompt = typeof args[0] === 'string' ? args[0].trim() : '';

        if (!prompt) {
            const input = await vscode.window.showInputBox({
                title:          'AI Context Optimizer – Run Candidate Pipeline',
                prompt:         'Describe your task to retrieve candidate files',
                placeHolder:    'Fix the authentication service',
                ignoreFocusOut: true,
            });
            prompt = input?.trim() ?? '';
        }

        if (!prompt) { return; }

        if (!this.queryService.isIndexAvailable()) {
            vscode.window.showWarningMessage(
                'AI Context Optimizer: Please build the semantic index first.'
            );
            return;
        }

        this.logger.info(`[RunCandidatePipelineCommand] running pipeline for: "${prompt}"`);

        try {
            // 1. Extract keywords
            const keywords = this.keywordExtractor.extractKeywords(prompt);

            // 2. Gather version info for caching
            const summary      = this.queryService.getWorkspaceSummary();
            const indexVersion = summary.indexedAt;
            const graphVersion: string | null = null;  // dep graph version available via depQueryService if needed

            // 3. Build request with defaults
            const request = defaultCandidateRequest(prompt, keywords, summary, indexVersion, graphVersion);

            // 4. Run the pipeline
            const { candidates, statistics } = this.aggregator.aggregate(request);

            // 5. Surface results in the dashboard
            this.dashboardStore.recordCandidatePipeline({
                providersExecuted:          statistics.providersExecuted,
                candidatesRetrieved:        statistics.candidatesRetrieved,
                duplicatesRemoved:          statistics.duplicatesRemoved,
                mergedCandidates:           statistics.mergedCandidates,
                averageRetrievalConfidence: statistics.averageRetrievalConfidence,
                perProviderCounts:          statistics.perProviderCounts,
                totalTimeMs:                statistics.totalTimeMs,
                ranAt:                      new Date().toISOString(),
            });

            vscode.window.showInformationMessage(
                `AI Context Optimizer: pipeline retrieved ${candidates.length} candidate(s) ` +
                `from ${statistics.providersExecuted} provider(s) in ${statistics.totalTimeMs}ms.`
            );

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.error(`[RunCandidatePipelineCommand] failed: ${msg}`);
            vscode.window.showErrorMessage(
                `AI Context Optimizer: candidate pipeline failed — ${msg}`
            );
        }
    }
}
