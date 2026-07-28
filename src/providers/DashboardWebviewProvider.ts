import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import { Constants } from '../utils/Constants';
import { ConfigManager } from '../utils/ConfigManager';
import { getDashboardHtml } from '../webview/DashboardHtml';
import {
    DashboardState,
    DashboardStats,
    HistoryEntry,
    IDashboardStore,
    ExtensionMessage,
    WebviewMessage,
    SemanticIndexSummary,
    DependencyGraphSummary,
    ContextPackageSummaryState,
    CandidatePipelineSummaryState,
    AIPipelineSummaryState,
    SemanticDiscoverySummaryState,
    FeatureUnderstandingSummaryState,
    IntentAnalysisSummaryState,
    ExplainabilitySummaryState,
    SmartContextSummaryState,
    PipelineValidationSummaryState,
    PreparedPromptClipboardSummaryState,
    CopilotSummaryState,
    AutoSetupSummary,
    WorkspaceHealthSummary,
    CopilotOneClickSummary,
    WorkflowStatusSummary,
    EntityAnalysisSummaryState,
    ContextBudgetStrategySummaryState,
    DependencyRankingSummaryState,
} from '../models/DashboardState';
import { OptimizePromptResult } from '../models/OptimizePromptResult';
import { WorkspaceAnalysisResult, WorkspaceAnalysisSummary } from '../models/WorkspaceAnalysisResult';
import { ContextBuildResult } from '../models/ContextBuildResult';
import { ValidationReport } from '../models/ValidationReport';

const MAX_HISTORY = 100;

export class DashboardWebviewProvider implements IDashboardStore {
    private currentPanel:      vscode.WebviewPanel | undefined;
    private history:           HistoryEntry[];
    private stats:             DashboardStats;
    private workspaceAnalysis: WorkspaceAnalysisSummary | null = null;
    private contextBuild:      ContextBuildResult | null = null;
    private semanticIndex:    SemanticIndexSummary    | null = null;
    private dependencyGraph:  DependencyGraphSummary  | null = null;
    private contextPackage:   ContextPackageSummaryState    | null = null;
    private candidatePipeline: CandidatePipelineSummaryState | null = null;
    private aiPipeline:        AIPipelineSummaryState          | null = null;
    private semanticDiscovery: SemanticDiscoverySummaryState    | null = null;
    private featureUnderstanding: FeatureUnderstandingSummaryState | null = null;
    private intentAnalysis:    IntentAnalysisSummaryState      | null = null;
    private explainability:    ExplainabilitySummaryState      | null = null;
    private smartContext:       SmartContextSummaryState         | null = null;
    private pipelineValidation: PipelineValidationSummaryState   | null = null;
    private preparedPromptClipboard: PreparedPromptClipboardSummaryState | null = null;
    private copilotPrompt:       CopilotSummaryState              | null = null;
    private autoSetup:           AutoSetupSummary                 | null = null;
    private workspaceHealth:     WorkspaceHealthSummary           | null = null;
    private oneClickWorkflow:    CopilotOneClickSummary           | null = null;
    private workflowStatus:      WorkflowStatusSummary            | null = null;
    private entityAnalysis:      EntityAnalysisSummaryState       | null = null;
    private contextBudgetStrategy: ContextBudgetStrategySummaryState | null = null;
    private dependencyRanking:       DependencyRankingSummaryState       | null = null;

    constructor(
        private readonly extensionUri: vscode.Uri,
        private readonly globalState:  vscode.Memento,
    ) {
        this.history = this.globalState.get<HistoryEntry[]>(Constants.GlobalState.OPTIMIZATION_HISTORY, []);
        this.stats   = DashboardWebviewProvider.emptyStats();
        this.recalculateStats();
    }

    // ── Public API ────────────────────────────────────────────────────────────

    show(): void {
        if (this.currentPanel) {
            this.currentPanel.reveal(vscode.ViewColumn.One);
            return;
        }

        const nonce = randomBytes(16).toString('hex');

        this.currentPanel = vscode.window.createWebviewPanel(
            Constants.Webview.DASHBOARD_VIEW_TYPE,
            Constants.Webview.DASHBOARD_TITLE,
            vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [this.extensionUri],
            }
        );

        this.currentPanel.webview.html = getDashboardHtml(this.currentPanel.webview, nonce);

        this.currentPanel.webview.onDidReceiveMessage(
            (msg: WebviewMessage) => this.handleWebviewMessage(msg)
        );

        this.currentPanel.onDidDispose(() => {
            this.currentPanel = undefined;
        });
    }

    /** Called by OptimizePromptCommand (legacy — no quality data). */
    recordOptimization(result: OptimizePromptResult): void {
        const entry: HistoryEntry = {
            id:             randomBytes(8).toString('hex'),
            timestamp:      new Date().toISOString(),
            originalPrompt:  result.originalPrompt,
            optimizedPrompt: result.optimizedPrompt,
            originalTokens:  result.originalTokenCount,
            optimizedTokens: result.optimizedTokenCount,
            savedTokens:     Math.max(0, result.originalTokenCount - result.optimizedTokenCount),
            reductionPct:    result.reductionPercentage,
            appliedRules:    result.suggestions,
        };
        this.addHistoryEntry(entry);
    }

    /** Called by OptimizePromptCommand (Sprint 2 — full validation report). */
    recordValidation(report: ValidationReport): void {
        const opt = report.optimizationResult;
        const entry: HistoryEntry = {
            id:                  randomBytes(8).toString('hex'),
            timestamp:           report.timestamp,
            originalPrompt:      report.originalPrompt,
            optimizedPrompt:     report.optimizedPrompt,
            originalTokens:      opt.originalTokenCount,
            optimizedTokens:     opt.optimizedTokenCount,
            savedTokens:         Math.max(0, opt.originalTokenCount - opt.optimizedTokenCount),
            reductionPct:        opt.reductionPercentage,
            appliedRules:        opt.suggestions,
            qualityBefore:       report.qualityBefore.score,
            qualityAfter:        report.qualityAfter.score,
            sensitiveFindings:   report.sensitiveMatches.length,
            qualitySuggestions:  report.qualityBefore.suggestions.map(s => s.title),
        };
        this.addHistoryEntry(entry);
    }

    /** Called by AnalyzeWorkspaceCommand after every successful scan. */
    recordWorkspaceAnalysis(result: WorkspaceAnalysisResult): void {
        this.workspaceAnalysis = this.toSummary(result);
        this.postMessage({ type: 'workspaceUpdated', result: this.workspaceAnalysis });
    }

    /** Called by BuildContextCommand (and internally) after every build. */
    recordContextBuild(result: ContextBuildResult): void {
        this.contextBuild = result;
        this.postMessage({ type: 'contextBuildCompleted', result });
    }

    /** Called by IndexWorkspaceCommand after a successful index build. */
    recordSemanticIndex(summary: SemanticIndexSummary): void {
        this.semanticIndex = summary;
        this.postMessage({ type: 'semanticIndexUpdated', summary });
    }

    /** Called by BuildDependencyGraphCommand after a successful graph build. */
    recordDependencyGraph(summary: DependencyGraphSummary): void {
        this.dependencyGraph = summary;
        this.postMessage({ type: 'dependencyGraphUpdated', summary });
    }

    /** Called by AssembleContextCommand after a successful context package assembly. */
    recordContextPackage(summary: ContextPackageSummaryState): void {
        this.contextPackage = summary;
        this.postMessage({ type: 'contextPackageAssembled', summary });
    }

    /** Called by RunCandidatePipelineCommand after a successful pipeline run. */
    recordCandidatePipeline(summary: CandidatePipelineSummaryState): void {
        this.candidatePipeline = summary;
        this.postMessage({ type: 'candidatePipelineCompleted', summary });
    }

    /** Called by RunAIPipelineCommand after a successful orchestrator run. */
    recordAIPipeline(summary: AIPipelineSummaryState): void {
        this.aiPipeline = summary;
        this.postMessage({ type: 'aiPipelineCompleted', summary });
    }

    /** Called by RunAIPipelineCommand after semantic discovery data is available. */
    recordSemanticDiscovery(summary: SemanticDiscoverySummaryState): void {
        this.semanticDiscovery = summary;
        this.postMessage({ type: 'semanticDiscoveryCompleted', summary });
    }

    /** Called by RunAIPipelineCommand after feature understanding data is available. */
    recordFeatureUnderstanding(summary: FeatureUnderstandingSummaryState): void {
        this.featureUnderstanding = summary;
        this.postMessage({ type: 'featureUnderstandingCompleted', summary });
    }

    /** Called by RunAIPipelineCommand after intent analysis is available. */
    recordIntentAnalysis(summary: IntentAnalysisSummaryState): void {
        this.intentAnalysis = summary;
        this.postMessage({ type: 'intentAnalysisCompleted', summary });
    }

    /** Called by RunAIPipelineCommand after explainability results are available. */
    recordExplainability(summary: ExplainabilitySummaryState): void {
        this.explainability = summary;
        this.postMessage({ type: 'explainabilityCompleted', summary });
    }

    /** Called by RunAIPipelineCommand after smart context generation is available. */
    recordSmartContext(summary: SmartContextSummaryState): void {
        this.smartContext = summary;
        this.postMessage({ type: 'smartContextCompleted', summary });
    }

    /** Called by RunAIPipelineCommand after pipeline validation is available. */
    recordPipelineValidation(summary: PipelineValidationSummaryState): void {
        this.pipelineValidation = summary;
        this.postMessage({ type: 'pipelineValidationCompleted', summary });
    }

    /** Called by Prepare Prompt workflow after clipboard handling completes. */
    recordPreparedPromptClipboard(summary: PreparedPromptClipboardSummaryState): void {
        this.preparedPromptClipboard = summary;
        this.postMessage({ type: 'preparedPromptClipboardUpdated', summary });
    }

    /** Called by GenerateCopilotPromptCommand after a Copilot prompt is generated. */
    recordCopilotPrompt(summary: CopilotSummaryState): void {
        this.copilotPrompt = summary;
        this.postMessage({ type: 'copilotPromptGenerated', summary });
    }

    /** Called by CopyCopilotPromptCommand and ExportCopilotPromptCommand. */
    updateCopilotWorkflow(workflow: { copied: boolean; exportFormat: string | null }): void {
        if (this.copilotPrompt) {
            this.copilotPrompt = { ...this.copilotPrompt, copied: workflow.copied, exportFormat: workflow.exportFormat };
        }
        this.postMessage({ type: 'copilotWorkflowUpdated', workflow });
    }

    /** Called by GenerateCopilotPromptCommand after the auto-setup prerequisite phase. */
    recordAutoSetup(summary: AutoSetupSummary): void {
        this.autoSetup = summary;
        this.postMessage({ type: 'autoSetupCompleted', summary });
    }

    /** Called by GenerateCopilotPromptCommand after the workspace validation pass. */
    recordWorkspaceHealth(summary: WorkspaceHealthSummary): void {
        this.workspaceHealth = summary;
        this.postMessage({ type: 'workspaceHealthUpdated', summary });
    }

    /** Called by GenerateCopilotPromptCommand after the one-click workflow completes. */
    recordOneClickWorkflow(summary: CopilotOneClickSummary): void {
        this.oneClickWorkflow = summary;
        this.postMessage({ type: 'oneClickWorkflowCompleted', summary });
    }

    /** Called by GenerateCopilotPromptCommand at the end of each full run. */
    recordWorkflowStatus(summary: WorkflowStatusSummary): void {
        this.workflowStatus = summary;
        this.postMessage({ type: 'workflowStatusUpdated', summary });
    }

    /** Called by GenerateCopilotPromptCommand when entity analysis is available. RC3.4.2.3. */
    recordEntityAnalysis(summary: EntityAnalysisSummaryState): void {
        this.entityAnalysis = summary;
        this.postMessage({ type: 'entityAnalysisCompleted', summary });
    }

    /** Called by GenerateCopilotPromptCommand after Phase 3.6. Sprint 3.6. */
    recordContextBudgetStrategy(summary: ContextBudgetStrategySummaryState): void {
        this.contextBudgetStrategy = summary;
        this.postMessage({ type: 'contextBudgetStrategyUpdated', summary });
    }

    /** Called by GenerateCopilotPromptCommand after Phase 3.7. RC3.6.1. */
    recordDependencyRanking(summary: DependencyRankingSummaryState): void {
        this.dependencyRanking = summary;
        this.postMessage({ type: 'dependencyRankingUpdated', summary });
    }

    dispose(): void {
        this.currentPanel?.dispose();
    }

    // ── Message handling ──────────────────────────────────────────────────────

    private handleWebviewMessage(msg: WebviewMessage): void {
        switch (msg.type) {
            case 'ready':
                this.postMessage({ type: 'init', state: this.currentState() });
                break;

            case 'clearHistory':
                this.history = [];
                this.stats   = DashboardWebviewProvider.emptyStats();
                this.globalState.update(Constants.GlobalState.OPTIMIZATION_HISTORY, []);
                this.postMessage({ type: 'historyCleared' });
                break;

            case 'copyEntry': {
                const entry = this.history.find(e => e.id === msg.id);
                if (entry) {
                    vscode.env.clipboard.writeText(entry.optimizedPrompt).then(() => {
                        vscode.window.showInformationMessage('Optimized prompt copied to clipboard.');
                    }, (err: unknown) => {
                        vscode.window.showErrorMessage(`Failed to copy prompt: ${String(err)}`);
                    });
                }
                break;
            }

            case 'copyOriginalEntry': {
                const entry = this.history.find(e => e.id === msg.id);
                if (entry) {
                    vscode.env.clipboard.writeText(entry.originalPrompt).then(() => {
                        vscode.window.showInformationMessage('Original prompt copied to clipboard.');
                    }, (err: unknown) => {
                        vscode.window.showErrorMessage(`Failed to copy prompt: ${String(err)}`);
                    });
                }
                break;
            }

            case 'openOptimize':
                vscode.commands.executeCommand(Constants.Commands.OPTIMIZE_PROMPT);
                break;

            case 'analyzeWorkspace':
                vscode.commands.executeCommand(Constants.Commands.ANALYZE_WORKSPACE);
                break;

            case 'buildSemanticIndex':
                this.postMessage({ type: 'semanticIndexing' });
                vscode.commands.executeCommand(Constants.Commands.INDEX_WORKSPACE);
                break;

            case 'buildDependencyGraph':
                this.postMessage({ type: 'dependencyGraphBuilding' });
                vscode.commands.executeCommand(Constants.Commands.BUILD_DEPENDENCY_GRAPH);
                break;

            case 'assembleContext': {
                const asmPrompt = msg.prompt?.trim();
                if (!asmPrompt || asmPrompt.length > 2000) { break; }
                const budget = (typeof msg.budgetTokens === 'number' && msg.budgetTokens > 0)
                    ? msg.budgetTokens : 16_000;
                this.postMessage({ type: 'contextPackageAssembling' });
                vscode.commands.executeCommand(Constants.Commands.ASSEMBLE_CONTEXT, asmPrompt, budget);
                break;
            }

            case 'runCandidatePipeline': {
                const pipelinePrompt = msg.prompt?.trim();
                if (!pipelinePrompt || pipelinePrompt.length > 2000) { break; }
                this.postMessage({ type: 'candidatePipelineRunning' });
                vscode.commands.executeCommand(Constants.Commands.RUN_CANDIDATE_PIPELINE, pipelinePrompt);
                break;
            }

            case 'runAIPipeline': {
                const aiPrompt = msg.prompt?.trim();
                if (!aiPrompt || aiPrompt.length > 2000) { break; }
                const aiBudget = (typeof msg.budgetTokens === 'number' && msg.budgetTokens > 0)
                    ? msg.budgetTokens : 16_000;
                this.postMessage({ type: 'aiPipelineRunning' });
                vscode.commands.executeCommand(Constants.Commands.RUN_AI_PIPELINE, aiPrompt, aiBudget);
                break;
            }

            case 'buildContext': {
                const prompt = msg.prompt?.trim();
                if (!prompt || prompt.length > 1000) { break; }
                this.postMessage({ type: 'contextBuilding' });
                vscode.commands.executeCommand(Constants.Commands.BUILD_CONTEXT, prompt);
                break;
            }

            case 'dismissOnboardingBanner':
                this.globalState.update(Constants.GlobalState.ONBOARDING_BANNER_DISMISSED, true);
                break;
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private addHistoryEntry(entry: HistoryEntry): void {
        // Prevent consecutive duplicate entries (e.g. repeated rapid optimizations)
        if (
            this.history.length > 0 &&
            this.history[0].originalPrompt  === entry.originalPrompt &&
            this.history[0].optimizedPrompt === entry.optimizedPrompt
        ) {
            return;
        }
        this.history.unshift(entry);
        if (this.history.length > MAX_HISTORY) {
            this.history.length = MAX_HISTORY;
        }
        this.recalculateStats();
        this.persistHistory();
        this.postMessage({ type: 'entryAdded', entry, stats: this.stats });
    }

    private persistHistory(): void {
        if (ConfigManager.enablePromptHistory()) {
            this.globalState.update(Constants.GlobalState.OPTIMIZATION_HISTORY, this.history);
        }
    }

    private postMessage(msg: ExtensionMessage): void {
        this.currentPanel?.webview.postMessage(msg);
    }

    private currentState(): DashboardState {
        return {
            stats:             this.stats,
            history:           this.history,
            workspaceAnalysis: this.workspaceAnalysis,
            contextBuild:      this.contextBuild,
            semanticIndex:     this.semanticIndex,
            dependencyGraph:   this.dependencyGraph,
            contextPackage:    this.contextPackage,
            candidatePipeline: this.candidatePipeline,
            aiPipeline:        this.aiPipeline,
            semanticDiscovery: this.semanticDiscovery,
            featureUnderstanding: this.featureUnderstanding,
            intentAnalysis:    this.intentAnalysis,
            explainability:    this.explainability,
            smartContext:      this.smartContext,
            pipelineValidation: this.pipelineValidation,
            preparedPromptClipboard: this.preparedPromptClipboard,
            copilotPrompt:      this.copilotPrompt,
            autoSetup:          this.autoSetup,
            workspaceHealth:     this.workspaceHealth,
            oneClickWorkflow:    this.oneClickWorkflow,
            workflowStatus:      this.workflowStatus,
            entityAnalysis:      this.entityAnalysis,
            contextBudgetStrategy: this.contextBudgetStrategy,
            dependencyRanking:     this.dependencyRanking,
            showOnboardingBanner: !this.globalState.get<boolean>(Constants.GlobalState.ONBOARDING_BANNER_DISMISSED),
        };
    }

    private toSummary(result: WorkspaceAnalysisResult): WorkspaceAnalysisSummary {
        return {
            workspaceName:    result.workspaceName,
            totalFiles:       result.totalFiles,
            totalFolders:     result.totalFolders,
            totalTokens:      result.totalTokens,
            totalSizeInBytes: result.totalSizeInBytes,
            totalLines:       result.totalLines,
            filesByLanguage:  result.filesByLanguage,
            largestFiles:     result.largestFiles.map(f => ({
                relativePath: f.relativePath,
                language:     f.language,
                sizeInBytes:  f.sizeInBytes,
                tokenCount:   f.tokenCount,
                lineCount:    f.lineCount,
            })),
            analysisTimestamp: result.analysisTimestamp,
        };
    }

    private recalculateStats(): void {
        const count = this.history.length;
        if (count === 0) {
            this.stats = DashboardWebviewProvider.emptyStats();
            return;
        }

        let totalOrig       = 0;
        let totalOpt        = 0;
        let totalPct        = 0;
        let totalQualBefore = 0;
        let qualBeforeCount = 0;
        let totalQualAfter  = 0;
        let qualAfterCount  = 0;
        let totalSensitive  = 0;

        for (const e of this.history) {
            totalOrig += e.originalTokens;
            totalOpt  += e.optimizedTokens;
            totalPct  += e.reductionPct;
            if (e.qualityBefore !== undefined) { totalQualBefore += e.qualityBefore; qualBeforeCount++; }
            if (e.qualityAfter  !== undefined) { totalQualAfter  += e.qualityAfter;  qualAfterCount++;  }
            totalSensitive += e.sensitiveFindings ?? 0;
        }

        this.stats = {
            totalOriginalTokens:    totalOrig,
            totalOptimizedTokens:   totalOpt,
            totalSavedTokens:       Math.max(0, totalOrig - totalOpt),
            averageReductionPct:    Math.round(totalPct / count),
            totalOptimizations:     count,
            averageQualityBefore:   qualBeforeCount > 0 ? Math.round(totalQualBefore / qualBeforeCount) : 0,
            averageQualityAfter:    qualAfterCount  > 0 ? Math.round(totalQualAfter  / qualAfterCount)  : 0,
            totalSensitiveFindings: totalSensitive,
        };
    }

    private static emptyStats(): DashboardStats {
        return {
            totalOriginalTokens:    0,
            totalOptimizedTokens:   0,
            totalSavedTokens:       0,
            averageReductionPct:    0,
            totalOptimizations:     0,
            averageQualityBefore:   0,
            averageQualityAfter:    0,
            totalSensitiveFindings: 0,
        };
    }
}
