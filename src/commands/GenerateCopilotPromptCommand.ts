import * as vscode                    from 'vscode';
import { ICommand }                   from '../models/ICommand';
import { Constants }                  from '../utils/Constants';
import { ILogger }                    from '../models/ILogger';
import { IDashboardStore,
         SemanticIndexSummary,
         DependencyGraphSummary,
         AutoSetupSummary,
         WorkspaceHealthSummary,
         CopilotOneClickSummary,
         WorkflowStatusSummary,
         ContextBudgetStrategySummaryState,
         DependencyRankingSummaryState }     from '../models/DashboardState';
import { IAIRelevanceOrchestrator }   from '../interfaces/orchestrator/IAIRelevanceOrchestrator';
import { IWorkspaceQueryService }     from '../interfaces/query/IWorkspaceQueryService';
import { IWorkspaceIndexerService }   from '../interfaces/indexing/IWorkspaceIndexerService';
import { IDependencyGraphService }    from '../interfaces/dependency/IDependencyGraphService';
import { IDependencyQueryService }    from '../interfaces/dependency/query/IDependencyQueryService';
import { IWorkspaceStateService }     from '../interfaces/workspace/IWorkspaceStateService';
import { ICopilotAvailabilityService } from '../interfaces/copilot/ICopilotAvailabilityService';
import { ICopilotIntegrationService } from '../interfaces/copilot/ICopilotIntegrationService';
import { CopilotResultStore }         from '../services/copilot/CopilotResultStore';
import { CopilotPromptStyle }         from '../models/copilot/CopilotPromptStyle';
import { LLMTarget }                  from '../models/copilot/LLMTarget';
import { defaultAIRequest }           from '../models/orchestrator/AIRequest';
import { TokenBudget }                from '../models/context/ContextBudget';
import { ConfigManager }              from '../utils/ConfigManager';

/** Quick-pick items for the prompt style selector. Exported for reuse by subcommands. */
export const STYLE_ITEMS: Array<{ label: string; description: string; style: CopilotPromptStyle }> = [
    { label: 'Balanced',            description: 'All sections at moderate depth — default',                       style: CopilotPromptStyle.Balanced },
    { label: 'Minimal',             description: 'Compact prompt — top files and task only',                       style: CopilotPromptStyle.Minimal },
    { label: 'Detailed',            description: 'Full context — all files, explainability, and smart context',    style: CopilotPromptStyle.Detailed },
    { label: 'Debug',               description: 'Full diagnostics + pipeline validation data',                    style: CopilotPromptStyle.Debug },
    { label: 'Architecture Review', description: 'Emphasises dependencies, interfaces, and design patterns',       style: CopilotPromptStyle.ArchitectureReview },
    { label: 'Code Review',         description: 'Focuses on quality, patterns, and correctness',                  style: CopilotPromptStyle.CodeReview },
    { label: 'Bug Fix',             description: 'Focuses on error paths and affected files',                      style: CopilotPromptStyle.BugFix },
];

/**
 * AI Context Optimizer: Generate Copilot Prompt
 *
 * Single public entry point for the complete one-click workflow:
 *   0. Auto-verify / auto-build prerequisites (semantic index, dependency graph).
 *   1. Prompt the user for their task description and style.
 *   2. Run the AI pipeline to assemble context.
 *   3. Generate a Copilot-ready prompt from the pipeline output.
 *   4. Store the result and update the dashboard.
 *   5. Auto-copy the prompt to the clipboard.
 *   6. Detect GitHub Copilot Chat availability.
 *   7. Open Copilot Chat automatically (if available and enabled).
 *   8. Show a friendly completion notification.
 */
export class GenerateCopilotPromptCommand implements ICommand {

    readonly commandId: string = Constants.Commands.GENERATE_COPILOT_PROMPT;

    constructor(
        private readonly _orchestrator:          IAIRelevanceOrchestrator,
        private readonly _queryService:          IWorkspaceQueryService,
        private readonly _indexer:               IWorkspaceIndexerService,
        private readonly _graphService:          IDependencyGraphService,
        private readonly _depQueryService:       IDependencyQueryService,
        private readonly _workspaceState:        IWorkspaceStateService,
        private readonly _copilotAvailability:   ICopilotAvailabilityService,
        private readonly _copilot:               ICopilotIntegrationService,
        private readonly _store:                 CopilotResultStore,
        private readonly _dashboard:             IDashboardStore,
        private readonly _logger:                ILogger,
    ) {}

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const d = vscode.commands.registerCommand(this.commandId, (...args: unknown[]) =>
            this.execute(...args)
        );
        context.subscriptions.push(d);
        return d;
    }

    async execute(...args: unknown[]): Promise<void> {
        const workflowStartMs = Date.now();
        const workflowStartAt = new Date().toISOString();

        // ── 1. Collect prompt text ─────────────────────────────────────────────
        let prompt = typeof args[0] === 'string' ? args[0].trim() : '';

        if (!prompt) {
            const input = await vscode.window.showInputBox({
                title:          'AI Context Optimizer — Generate Copilot Prompt',
                prompt:         'Describe your task to generate a GitHub Copilot prompt',
                placeHolder:    'Refactor the authentication service to use dependency injection',
                ignoreFocusOut: true,
            });
            prompt = input?.trim() ?? '';
        }
        if (!prompt) { return; }

        // ── 2. Auto-verify and build prerequisites (zero manual setup) ─────────
        const setup = await this._ensurePrerequisites();
        if (!setup.ok) { return; }

        // ── 3. Resolve prompt style ────────────────────────────────────────────
        const style = await this._resolveStyle();
        if (style === undefined) { return; }

        const tokenBudget  = ConfigManager.copilotDefaultTokenBudget();
        const defaultFormat = ConfigManager.copilotDefaultExportFormat();

        this._logger.info(`[GenerateCopilotPromptCommand] Starting pipeline for: "${prompt}" (style: ${style})`);

        // Variables written inside withProgress, consumed after for notification.
        let clipboardStatus: 'Copied' | 'Manual' | 'Disabled' | 'Failed' = 'Manual';
        let copilotStatus:   'Installed' | 'NotInstalled' = 'NotInstalled';
        let chatLaunchStatus: 'Success' | 'Failed' | 'Skipped' = 'Skipped';
        let clipboardMs   = 0;
        let chatLaunchMs  = 0;
        let generationMs  = 0;

        try {
            await vscode.window.withProgress(
                {
                    location: vscode.ProgressLocation.Notification,
                    title:    'AI Context Optimizer',
                    cancellable: false,
                },
                async progress => {
                    // ── 4. Run AI pipeline ─────────────────────────────────────
                    progress.report({ message: 'Finding the most relevant files…' });
                    vscode.window.setStatusBarMessage('$(loading~spin) AI Context Optimizer: Finding relevant files…', 15000);
                    const aiRequest  = defaultAIRequest(prompt, tokenBudget);
                    const aiResponse = this._orchestrator.run(aiRequest);

                    // ── 5. Generate Copilot prompt ─────────────────────────────
                    progress.report({ message: 'Creating optimized AI context…' });
                    vscode.window.setStatusBarMessage('$(loading~spin) AI Context Optimizer: Creating optimized AI context…', 15000);
                    const copilotRequest = {
                        aiResponse,
                        style,
                        target:         LLMTarget.GitHubCopilot,
                        exportOptions: {
                            format:          defaultFormat,
                            style,
                            target:          LLMTarget.GitHubCopilot,
                            maxTokens:       tokenBudget,
                            includeMetadata: true,
                        },
                        maxPromptTokens: tokenBudget,
                        requestedAt:     new Date().toISOString(),
                    };
                    const result = this._copilot.generate(copilotRequest);
                    this._store.setResult(result);

                    // ── 6. Dashboard — pipeline sections ──────────────────────
                    const pipelineStats = aiResponse.statistics;
                    this._dashboard.recordAIPipeline({
                        executionTimeMs:  pipelineStats.totalMs,
                        candidateCount:   pipelineStats.candidateCount,
                        rankedCount:      pipelineStats.rankedCount,
                        contextFileCount: pipelineStats.contextFileCount,
                        estimatedTokens:  pipelineStats.estimatedTokens,
                        ranAt:            aiResponse.ranAt,
                    });

                    if (aiResponse.semanticDiscovery) {
                        const sd = aiResponse.semanticDiscovery;
                        const activeSignals = Object.entries(sd.statistics.signalHits)
                            .filter(([, count]) => count > 0)
                            .sort((a, b) => b[1] - a[1])
                            .map(([name]) => name)
                            .slice(0, 10);

                        this._dashboard.recordSemanticDiscovery({
                            candidateCount:            sd.statistics.candidatesDiscovered,
                            durationMs:                sd.statistics.durationMs,
                            discoverySignals:          activeSignals,
                            businessVocabularyMatches: sd.statistics.vocabularyMatches,
                            businessEntityMatches:     sd.statistics.businessEntityMatches,
                            folderMatches:             sd.statistics.folderMatches,
                            dependencyMatches:         sd.statistics.dependencyMatches,
                            crossLayerMatches:         sd.statistics.crossLayerMatches,
                            namespaceMatches:          sd.statistics.namespaceMatches,
                            technologyMatches:         sd.statistics.technologyMatches,
                            domainMatches:             sd.statistics.domainMatches,
                            crossLayerRelationships:   sd.statistics.crossLayerRelationships,
                            expandedKeywordCount:      sd.statistics.expandedKeywordCount,
                            ranAt:                     aiResponse.ranAt,
                        });

                        this._dashboard.recordFeatureUnderstanding({
                            detectedFeature:           sd.featureAnalysis.detectedFeature,
                            detectedBusinessEntity:    sd.featureAnalysis.detectedBusinessEntity,
                            detectedTechnologies:      sd.featureAnalysis.detectedTechnologies,
                            detectedOperations:        sd.featureAnalysis.detectedOperations,
                            businessVocabularyMatches: sd.featureAnalysis.businessVocabularyMatches,
                            discoveryTimeMs:           sd.statistics.featureAnalysisMs,
                            candidateCount:            sd.statistics.candidatesDiscovered,
                            discoverySignals:          activeSignals,
                            crossLayerRelationships:   sd.statistics.crossLayerRelationships,
                            analysedAt:                sd.featureAnalysis.analysedAt,
                        });
                    }

                    if (aiResponse.intentAnalysis) {
                        const ia = aiResponse.intentAnalysis;
                        this._dashboard.recordIntentAnalysis({
                            primaryIntent:   ia.primaryIntent,
                            secondaryIntent: ia.secondaryIntents[0] ?? '',
                            confidence:      ia.confidence,
                            technologies:    ia.technologies,
                            operations:      ia.operations,
                            keywords:        ia.keywords.map(k => k.canonical),
                            entities:        ia.entities.map(e => ({ value: e.value, type: e.type })),
                            matchedRules:    ia.matchedRules,
                            matchedAction:   ia.matchedAction,
                            matchedDomain:   ia.matchedDomain,
                            primaryReason:   ia.primaryReason,
                            warnings:        ia.warnings,
                            analysisMs:      ia.statistics.analysisMs,
                            analysedAt:      ia.analysedAt,
                        });
                    }

                    if (aiResponse.explanationResult) {
                        const er = aiResponse.explanationResult;
                        this._dashboard.recordExplainability({
                            topFile:        er.items[0]?.relativePath ?? null,
                            topConfidence:  er.items[0]?.confidence ?? 0,
                            topReasons:     er.summary.topReasons.slice(0, 5).map(r => ({
                                category:   r.category,
                                reason:     r.reason,
                                confidence: r.confidence,
                                evidence:   r.evidence,
                            })),
                            shortSummary:   er.summary.shortSummary,
                            filesExplained: er.statistics.filesExplained,
                            reasonCount:    er.statistics.totalReasons,
                            generationMs:   er.statistics.generationMs,
                            generatedAt:    er.generatedAt,
                        });
                    }

                    if (aiResponse.smartContext) {
                        const sc = aiResponse.smartContext;
                        this._dashboard.recordSmartContext({
                            filesProcessed:        sc.statistics.filesProcessed,
                            methodsIncluded:       sc.summary.totalMethodsIncluded,
                            dependenciesIncluded:  sc.summary.totalDependenciesIncluded,
                            configItemsIncluded:   sc.summary.totalConfigItemsIncluded,
                            estimatedTokensBefore: sc.summary.estimatedTokensBefore,
                            estimatedTokensAfter:  sc.summary.estimatedTokensAfter,
                            tokenReductionPct:     sc.summary.tokenReductionPct,
                            qualityScore:          sc.qualityScore.overall,
                            qualityRecommendations: sc.qualityScore.recommendations.slice(0, 3),
                            generationMs:          sc.statistics.generationMs,
                            generatedAt:           sc.generatedAt,
                        });
                    }

                    if (aiResponse.pipelineValidation) {
                        const pv = aiResponse.pipelineValidation;
                        this._dashboard.recordPipelineValidation({
                            healthScore:     pv.health.score,
                            healthLabel:     pv.health.label,
                            stageCount:      pv.stageResults.length,
                            successCount:    pv.health.successfulStages,
                            warningCount:    pv.health.warningStages,
                            errorCount:      pv.health.failedStages,
                            skippedCount:    pv.health.skippedStages,
                            totalMs:         pv.validationMs,
                            cacheHitRatio:   pv.health.cacheHitRatio,
                            recommendations: pv.recommendations.slice(0, 5).map(r => r.message),
                            issues:          pv.issues.slice(0, 20).map(i => ({
                                stage:    i.stage,
                                severity: i.severity,
                                message:  i.message,
                            })),
                            validatedAt:     pv.validatedAt,
                        });
                    }

                    // ── Entity analysis dashboard record ──────────────────────
                    if (aiResponse.entityAnalysis) {
                        const ea = aiResponse.entityAnalysis;
                        this._dashboard.recordEntityAnalysis({
                            entities: ea.entities.map(m => ({
                                value:           m.entityValue,
                                type:            m.entityType,
                                matchStatus:     m.matchStatus,
                                relativePath:    m.relativePath,
                                symbolName:      m.symbolName,
                                similarity:      m.similarity,
                                boostScore:      m.boostScore,
                                closestMatch:    m.closestMatch,
                                fallbackUsed:    m.fallbackUsed,
                                rankingStrategy: m.matchStatus === 'Exact'
                                    ? 'ExactMatch'
                                    : m.matchStatus === 'Fuzzy'
                                        ? 'FuzzyMatch'
                                        : m.fallbackUsed ? 'FallbackSimilarity' : 'NotFound',
                            })),
                            exactMatchCount: ea.exactMatchCount,
                            fuzzyMatchCount: ea.fuzzyMatchCount,
                            notFoundCount:   ea.notFoundCount,
                            fallbackMessage: ea.fallbackMessage,
                            analysisMs:      ea.analysisMs,
                            analysedAt:      ea.analysedAt,
                        });
                    }

                    // ── Context budget strategy dashboard record (Sprint 3.6) ──
                    if (aiResponse.contextBudgetStrategy) {
                        const cbs = aiResponse.contextBudgetStrategy;
                        const tokenBudgetUsed = cbs.maxTokens > 0 ? cbs.maxTokens : tokenBudget;
                        const actualTokens    = aiResponse.contextPackage.summary.estimatedTotalTokens;
                        const budgetSavedPct  = tokenBudgetUsed > 0
                            ? Math.max(0, Math.round(((tokenBudgetUsed - actualTokens) / tokenBudgetUsed) * 100))
                            : 0;
                        const strategySummary: ContextBudgetStrategySummaryState = {
                            budgetMode:       cbs.mode,
                            targetScope:      cbs.targetScope,
                            filesAllowed:     cbs.maxFiles,
                            filesSelected:    aiResponse.contextPackage.summary.totalFilesIncluded,
                            tokenBudget:      tokenBudgetUsed,
                            actualTokens,
                            budgetSavedPct,
                            entityName:       cbs.entityName,
                            entityType:       cbs.entityType,
                            entityConfidence: cbs.entityConfidence,
                            matchType:        cbs.matchType,
                            entityNames:      cbs.entityNames,
                        };
                        this._dashboard.recordContextBudgetStrategy(strategySummary);
                    }

                    // ── Dependency ranking dashboard record (RC3.6.1) ──────────
                    if (aiResponse.fileRoles !== null || aiResponse.dependencyChain !== null) {
                        const roleMap = aiResponse.fileRoles ?? new Map();
                        const roleDist: Record<string, number> = {};
                        for (const role of roleMap.values()) {
                            const key = String(role);
                            roleDist[key] = (roleDist[key] ?? 0) + 1;
                        }
                        const depSummary: DependencyRankingSummaryState = {
                            applied:           roleMap.size > 0,
                            scope:             aiResponse.contextBudgetStrategy?.targetScope ?? 'Unknown',
                            filesReclassified: roleMap.size,
                            roleDistribution:  roleDist,
                            chainAvailable:    aiResponse.dependencyChain?.isAvailable ?? false,
                            chainNodeCount:    aiResponse.dependencyChain?.nodes.length ?? 0,
                        };
                        this._dashboard.recordDependencyRanking(depSummary);
                    }

                    // ── 7. Dashboard — Copilot section ─────────────────────────
                    generationMs = result.statistics.generationMs;
                    this._dashboard.recordCopilotPrompt({
                        style,
                        target:               LLMTarget.GitHubCopilot,
                        estimatedTokens:      result.statistics.estimatedTokens,
                        estimatedCharacters:  result.statistics.estimatedCharacters,
                        sectionCount:         result.statistics.sectionCount,
                        tokenReductionPct:    result.statistics.tokenReductionPct,
                        budgetUsagePct:       result.statistics.budgetUsagePct,
                        generationMs:         result.statistics.generationMs,
                        copied:               false,
                        exportFormat:         null,
                        generatedAt:          result.generatedAt,
                    });

                    // ── 8. Auto-copy (non-blocking) ────────────────────────────
                    const autoCopyEnabled = ConfigManager.autoCopyPreparedPrompt();
                    if (autoCopyEnabled) {
                        progress.report({ message: 'Copying Prompt to Clipboard…' });
                        const t0Copy = Date.now();
                        try {
                            await vscode.env.clipboard.writeText(result.fullPrompt);
                            clipboardMs     = Date.now() - t0Copy;
                            clipboardStatus = 'Copied';
                            this._store.markCopied();
                            this._dashboard.updateCopilotWorkflow({ copied: true, exportFormat: null });
                            this._dashboard.recordPreparedPromptClipboard({
                                status: 'CopiedAutomatically',
                                recordedAt: new Date().toISOString(),
                            });
                            this._logger.info('[GenerateCopilotPromptCommand] Prompt copied to clipboard.');
                            vscode.window.showInformationMessage('✅ AI-ready prompt copied to clipboard.');
                        } catch (copyErr) {
                            clipboardStatus = 'Failed';
                            const copyMsg = copyErr instanceof Error ? copyErr.message : String(copyErr);
                            this._dashboard.recordPreparedPromptClipboard({
                                status: 'Failed',
                                recordedAt: new Date().toISOString(),
                            });
                            this._logger.error(`[GenerateCopilotPromptCommand] Clipboard copy failed: ${copyMsg}`);
                            vscode.window.showWarningMessage(
                                '⚠ Unable to copy the prompt automatically.\nYou can still copy it manually.'
                            );
                        }
                    } else {
                        clipboardStatus = 'Disabled';
                        this._dashboard.recordPreparedPromptClipboard({
                            status: 'Disabled',
                            recordedAt: new Date().toISOString(),
                        });
                        this._logger.info('[GenerateCopilotPromptCommand] Auto-copy disabled by configuration.');
                    }

                    // ── 9. Preview (optional) ──────────────────────────────────
                    if (ConfigManager.copilotShowPromptPreview()) {
                        progress.report({ message: 'Opening Prompt Preview…' });
                        const doc = await vscode.workspace.openTextDocument({
                            content:  result.fullPrompt,
                            language: 'markdown',
                        });
                        await vscode.window.showTextDocument(doc, { preview: true });
                    }

                    // ── 10. Detect GitHub Copilot Chat availability ────────────
                    const availability = this._copilotAvailability.checkAvailability();
                    copilotStatus = availability.installed ? 'Installed' : 'NotInstalled';

                    // ── 11. Open Copilot Chat ──────────────────────────────────
                    if (ConfigManager.copilotAutoOpenChat() && availability.installed) {
                        progress.report({ message: 'Opening GitHub Copilot Chat…' });
                        const t0Chat = Date.now();
                        const opened = await this._copilotAvailability.tryOpenCopilotChat();
                        chatLaunchMs     = Date.now() - t0Chat;
                        chatLaunchStatus = opened ? 'Success' : 'Failed';
                    }
                    // else: chatLaunchStatus remains 'Skipped'

                    // ── 12. Dashboard — one-click workflow ─────────────────────
                    this._dashboard.recordOneClickWorkflow({
                        promptGenerated:  true,
                        clipboardStatus,
                        copilotStatus,
                        chatLaunchStatus,
                        workflowStatus:   'Completed',
                        generationMs,
                        clipboardMs,
                        chatLaunchMs,
                        completedAt:      new Date().toISOString(),
                    });
                    progress.report({ message: 'Your prompt is ready!' });
                    vscode.window.setStatusBarMessage(
                        clipboardStatus === 'Copied'
                            ? '$(check) AI Context Optimizer: Prompt ready — press Ctrl+V in Copilot Chat'
                            : '$(check) AI Context Optimizer: Prompt generated',
                        ConfigManager.statusBarDurationSeconds() * 1000,
                    );
                    this._logger.info(
                        `[GenerateCopilotPromptCommand] Workflow completed ` +
                        `(clipboard: ${clipboardStatus}, copilot: ${copilotStatus}, ` +
                        `chat: ${chatLaunchStatus}).`
                    );
                }
            );

            // ── 13. Completion notification ────────────────────────────────────
            if (ConfigManager.copilotShowCompletionNotification()) {
                const msg = this._buildCompletionMessage(clipboardStatus, copilotStatus, chatLaunchStatus);
                // Re-check availability synchronously — avoids TypeScript CFA narrowing of outer let vars.
                const buttons: string[] = [];
                if (this._copilotAvailability.checkAvailability().installed) {
                    buttons.push('Open Copilot Chat');
                }
                buttons.push('Open Dashboard');
                const action = await vscode.window.showInformationMessage(msg, ...buttons);
                if (action === 'Open Copilot Chat') {
                    await this._copilotAvailability.tryOpenCopilotChat();
                } else if (action === 'Open Dashboard') {
                    vscode.commands.executeCommand(Constants.Commands.DASHBOARD);
                }
            }

            // ── Record auto-setup timing to dashboard ──────────────────────────
            this._dashboard.recordAutoSetup(setup.summary);

            // ── Record workflow status to dashboard (Sprint 3.4.2.4) ───────────
            const workspaceState = this._workspaceState.getState();
            const workflowSummary: WorkflowStatusSummary = {
                currentStep:         'Your prompt is ready!',
                status:              'Completed',
                totalWorkflowMs:     Date.now() - workflowStartMs,
                lastSuccessfulRunAt: new Date().toISOString(),
                workspaceFreshness:  workspaceState?.fingerprint ? 'Fresh' : 'Unknown',
                startedAt:           workflowStartAt,
                completedAt:         new Date().toISOString(),
            };
            this._dashboard.recordWorkflowStatus(workflowSummary);

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this._logger.error(`[GenerateCopilotPromptCommand] Failed: ${msg}`);
            vscode.window.setStatusBarMessage('$(error) AI Context Optimizer: Prompt generation failed', 8000);
            vscode.window.showErrorMessage(
                `AI Context Optimizer: Prompt generation failed. ${msg} ` +
                `If the problem persists, try running "AI Context Optimizer: Advanced: Build Semantic Index" first.`
            );
        }
    }

    // ── Style resolution ──────────────────────────────────────────────────────

    /**
     * Returns the prompt style to use for this command invocation.
     *
     * The default implementation reads the configured style from settings and
     * maps it to the enum, falling back to Balanced when the value is invalid.
     * Subclasses may override this to present a picker or accept the style via
     * another mechanism.  Returning `undefined` signals a user cancellation and
     * causes `execute()` to exit gracefully.
     */
    protected async _resolveStyle(): Promise<CopilotPromptStyle | undefined> {
        const configured = ConfigManager.copilotDefaultPromptStyle() as CopilotPromptStyle;
        return STYLE_ITEMS.find(i => i.style === configured)?.style ?? CopilotPromptStyle.Balanced;
    }

    // ── Completion notification builder ───────────────────────────────────────

    /**
     * Builds the friendly, context-aware completion message shown to the user
     * after the one-click workflow.  Never throws.
     */
    private _buildCompletionMessage(
        clipboardStatus:  'Copied' | 'Manual' | 'Disabled' | 'Failed',
        copilotStatus:    'Installed' | 'NotInstalled',
        chatLaunchStatus: 'Success' | 'Failed' | 'Skipped',
    ): string {
        let copied = 'Prompt generated. Use "Copy Copilot Prompt" to copy.';
        if (clipboardStatus === 'Copied') {
            copied = 'Prompt copied successfully.';
        } else if (clipboardStatus === 'Failed') {
            copied = 'Prompt generated, but automatic clipboard copy failed. Use "Copy Copilot Prompt" to copy.';
        } else if (clipboardStatus === 'Disabled') {
            copied = 'Prompt generated. Automatic clipboard copy is disabled.';
        }

        if (copilotStatus === 'NotInstalled') {
            return (
                `AI Context Optimizer: ${copied} ` +
                `GitHub Copilot Chat was not detected. ` +
                `You can paste this prompt into: GitHub Copilot, ChatGPT, Claude, or Gemini.`
            );
        }

        if (chatLaunchStatus === 'Success') {
            return (
                `AI Context Optimizer: ${copied} ` +
                `GitHub Copilot Chat is ready. ` +
                `Press Ctrl+V and Enter.`
            );
        }

        // Chat installed but failed to open
        return (
            `AI Context Optimizer: ${copied} ` +
            `Unable to automatically open GitHub Copilot Chat. ` +
            `Open Copilot Chat manually and press Ctrl+V.`
        );
    }

    // ── Prerequisites orchestration ───────────────────────────────────────────

    /**
     * Validates the workspace, then ensures both the semantic index and
     * dependency graph are present and fresh.
     *
     * Decision logic:
     *   - Run a lightweight workspace scan (paths + mtimes, no content reads).
     *   - If workspace changed OR index absent  → rebuild semantic index.
     *   - If workspace changed OR graph absent  → rebuild dependency graph.
     *   - Otherwise reuse cached data (no rebuilds).
     *
     * Returns `{ ok: true, summary }` on success, or `{ ok: false }` when a
     * prerequisite fails (a user-friendly notification has already been shown).
     */
    private async _ensurePrerequisites(): Promise<
        { ok: true; summary: AutoSetupSummary } | { ok: false }
    > {
        // ── Workspace check ────────────────────────────────────────────────────
        if (!vscode.workspace.workspaceFolders?.length) {
            const action = await vscode.window.showInformationMessage(
                'AI Context Optimizer: No workspace folder is open. ' +
                'Open a project folder to generate an optimized Copilot prompt.',
                'Open Folder…'
            );
            if (action === 'Open Folder…') {
                vscode.commands.executeCommand('vscode.openFolder');
            }
            return { ok: false };
        }

        // ── Workspace validation ───────────────────────────────────────────────
        let validation: Awaited<ReturnType<IWorkspaceStateService['validateWorkspace']>>;
        try {
            validation = await this._workspaceState.validateWorkspace();
        } catch (err) {
            // Validation failure is non-fatal: fall back to full rebuild.
            this._logger.error(
                `[GenerateCopilotPromptCommand] Workspace validation error (continuing): ${String(err)}`,
                err instanceof Error ? err : undefined,
            );
            // Synthesise a "stale" summary so the rebuild path is taken.
            const fallback = {
                status:              'RefreshRequired' as const,
                changed:             true,
                cacheHit:            false,
                validationMs:        0,
                indexStale:          true,
                graphStale:          true,
                validatedAt:         new Date().toISOString(),
                previousFingerprint: null,
                currentFingerprint:  {
                    workspaceRoot:   vscode.workspace.workspaceFolders[0].uri.fsPath,
                    fileCount:       0,
                    lastScanAt:      new Date().toISOString(),
                    checksum:        '00000000',
                    pipelineVersion: '3.4',
                },
            };
            validation = fallback;
        }

        const state = this._workspaceState.getState();

        if (validation.cacheHit) {
            this._logger.info('[GenerateCopilotPromptCommand] Workspace cache hit — no rebuild required.');
        } else {
            this._logger.info('[GenerateCopilotPromptCommand] Workspace changed — rebuilding index and graph.');
        }

        // ── Semantic Index ─────────────────────────────────────────────────────
        const indexCacheHit = !validation.indexStale;
        let   indexBuildMs  = 0;

        if (validation.indexStale) {
            this._logger.info('[GenerateCopilotPromptCommand] Semantic index stale — rebuilding.');
            try {
                indexBuildMs = await vscode.window.withProgress(
                    {
                        location:    vscode.ProgressLocation.Notification,
                        title:       'AI Context Optimizer',
                        cancellable: false,
                    },
                    async progress => {
                        progress.report({ message: 'Preparing your workspace…' });
                        // Force a full rebuild when the workspace has changed;
                        // use buildIndex() (returns cache) when index is only absent.
                        const index = validation.changed
                            ? await this._indexer.rebuildIndex()
                            : await this._indexer.buildIndex();

                        const summary = this._queryService.getWorkspaceSummary();
                        const indexSummary: SemanticIndexSummary = {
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
                        this._dashboard.recordSemanticIndex(indexSummary);
                        this._workspaceState.updateAfterIndexBuild(index);
                        return index.elapsedMs;
                    },
                );
            } catch (err) {
                this._logger.error(
                    `[GenerateCopilotPromptCommand] Semantic index build failed: ${String(err)}`,
                    err instanceof Error ? err : undefined,
                );
                vscode.window.showErrorMessage(
                    `AI Context Optimizer: Could not build the Semantic Index. ` +
                    `Ensure your workspace contains source files and try again. (${String(err)})`
                );
                return { ok: false };
            }
        } else {
            this._logger.info('[GenerateCopilotPromptCommand] Semantic index fresh — reusing cache.');
        }

        // ── Dependency Graph ───────────────────────────────────────────────────
        const graphCacheHit = !validation.graphStale;
        let   graphBuildMs  = 0;

        if (validation.graphStale) {
            this._logger.info('[GenerateCopilotPromptCommand] Dependency graph stale — rebuilding.');
            try {
                graphBuildMs = await vscode.window.withProgress(
                    {
                        location:    vscode.ProgressLocation.Notification,
                        title:       'AI Context Optimizer',
                        cancellable: false,
                    },
                    async progress => {
                        progress.report({ message: 'Understanding project relationships…' });
                        // Rebuild when workspace changed, build (cached) otherwise.
                        if (validation.changed) {
                            await this._graphService.rebuildGraph();
                        } else {
                            await this._graphService.buildGraph();
                        }
                        const stats = this._graphService.getStatistics();
                        if (stats) {
                            const queryStats = this._depQueryService.getQueryStatistics();
                            const top        = stats.topConnectedNodes[0];
                            const graphSummary: DependencyGraphSummary = {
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
                            this._dashboard.recordDependencyGraph(graphSummary);
                            this._workspaceState.updateAfterGraphBuild(stats.builtAt);
                            return stats.elapsedMs;
                        }
                        return 0;
                    },
                );
            } catch (err) {
                this._logger.error(
                    `[GenerateCopilotPromptCommand] Dependency graph build failed: ${String(err)}`,
                    err instanceof Error ? err : undefined,
                );
                vscode.window.showErrorMessage(
                    `AI Context Optimizer: Could not build the Dependency Graph. ` +
                    `Ensure the Semantic Index has been built and try again. (${String(err)})`
                );
                return { ok: false };
            }
        } else {
            this._logger.info('[GenerateCopilotPromptCommand] Dependency graph fresh — reusing cache.');
        }

        // ── Record workspace health to dashboard ───────────────────────────────
        const updatedState   = this._workspaceState.getState();
        const fp             = validation.currentFingerprint;
        const healthSummary: WorkspaceHealthSummary = {
            status:           validation.status,
            changed:          validation.changed,
            cacheHit:         validation.cacheHit,
            indexStale:       validation.indexStale,
            graphStale:       validation.graphStale,
            lastValidatedAt:  updatedState.lastValidatedAt,
            lastIndexBuiltAt: updatedState.lastIndexBuiltAt,
            lastGraphBuiltAt: updatedState.lastGraphBuiltAt,
            fingerprint: {
                workspaceRoot:   fp.workspaceRoot,
                fileCount:       fp.fileCount,
                checksum:        fp.checksum,
                pipelineVersion: fp.pipelineVersion,
            },
            validationMs:     validation.validationMs,
            refreshCount:     updatedState.refreshCount,
            cacheHitCount:    updatedState.cacheHitCount,
            validatedAt:      validation.validatedAt,
        };
        this._dashboard.recordWorkspaceHealth(healthSummary);

        const autoSetupSummary: AutoSetupSummary = {
            indexCacheHit,
            indexBuildMs,
            graphCacheHit,
            graphBuildMs,
            completedAt: new Date().toISOString(),
        };
        return { ok: true, summary: autoSetupSummary };
    }
}
