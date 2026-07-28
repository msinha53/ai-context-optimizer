import { OptimizePromptResult } from './OptimizePromptResult';
import { WorkspaceAnalysisResult, WorkspaceAnalysisSummary } from './WorkspaceAnalysisResult';
import { ContextBuildResult } from './ContextBuildResult';
import { ValidationReport } from './ValidationReport';
import { WorkspaceStatus } from './workspace/WorkspaceStatus';

// Re-export for webview consumers and command layer
export type { WorkspaceStatus };

// ── Domain types ─────────────────────────────────────────────────────────────

export interface DashboardStats {
    totalOriginalTokens:    number;
    totalOptimizedTokens:   number;
    totalSavedTokens:       number;
    averageReductionPct:    number;
    totalOptimizations:     number;
    // Sprint 2
    averageQualityBefore:   number;
    averageQualityAfter:    number;
    totalSensitiveFindings: number;
}

export interface HistoryEntry {
    id:              string;
    timestamp:       string;          // ISO 8601
    originalPrompt:  string;
    optimizedPrompt: string;
    originalTokens:  number;
    optimizedTokens: number;
    savedTokens:     number;
    reductionPct:    number;
    appliedRules:    string[];
    // Sprint 2 — optional for backward compatibility with persisted history
    qualityBefore?:       number;
    qualityAfter?:        number;
    sensitiveFindings?:   number;
    qualitySuggestions?:  string[];
}

/** Serialisable snapshot of the semantic index, safe to post to a webview. */
export interface SemanticIndexSummary {
    totalFiles:           number;
    totalClasses:         number;
    totalInterfaces:      number;
    totalFunctions:       number;
    totalMethods:         number;
    estimatedTotalTokens: number;
    builtAt:              string;  // ISO 8601
    elapsedMs:            number;
    largestFile: {
        relativePath:        string;
        fileSizeBytes:        number;
        lineCount:            number;
        estimatedTokenCount:  number;
    } | null;
    byLanguage: Array<{
        language:    string;
        fileCount:   number;
        totalLines:  number;
        totalTokens: number;
    }>;
}

/**
 * Serialisable AI relevance pipeline summary, safe to post to the webview.
 * Derived from AIExecutionStatistics.
 */
export interface AIPipelineSummaryState {
    executionTimeMs:  number;
    candidateCount:   number;
    rankedCount:      number;
    contextFileCount: number;
    estimatedTokens:  number;
    detectedDomain?:  string;
    domainConfidence?: number;
    detectedTechnologies?: string[];
    topRankingFactors?: string[];
    rankingReasons?: Array<{ relativePath: string; score: number; reasons: string[] }>;
    ranAt:            string;  // ISO 8601
}

/**
 * Serialisable semantic discovery summary, safe to post to the webview.
 * Derived from SemanticDiscoveryResult.
 */
export interface SemanticDiscoverySummaryState {
    candidateCount: number;
    durationMs: number;
    discoverySignals: string[];
    businessVocabularyMatches: number;
    businessEntityMatches: number;
    folderMatches: number;
    dependencyMatches: number;
    crossLayerMatches: number;
    namespaceMatches: number;
    technologyMatches: number;
    domainMatches: number;
    crossLayerRelationships: string[];
    expandedKeywordCount: number;
    ranAt: string;  // ISO 8601
}

/**
 * Serialisable feature understanding summary, safe to post to the webview.
 */
export interface FeatureUnderstandingSummaryState {
    detectedFeature: string;
    detectedBusinessEntity: string;
    detectedTechnologies: string[];
    detectedOperations: string[];
    businessVocabularyMatches: string[];
    discoveryTimeMs: number;
    candidateCount: number;
    discoverySignals: string[];
    crossLayerRelationships: string[];
    analysedAt: string; // ISO 8601
}

/**
 * Serialisable clipboard outcome for the Prepare Prompt workflow.
 * Recorded after markdown prompt generation completes.
 */
export interface PreparedPromptClipboardSummaryState {
    /** Final clipboard status for the latest Prepare Prompt run. */
    status:      'CopiedAutomatically' | 'Disabled' | 'Failed';
    /** ISO 8601 timestamp when the status was recorded. */
    recordedAt:  string;
}

/**
 * Serialisable intent analysis summary, safe to post to the webview.
 * Derived from IntentAnalysis.
 */
export interface IntentAnalysisSummaryState {
    primaryIntent:   string;
    secondaryIntent: string;
    confidence:      number;
    technologies:    string[];
    operations:      string[];
    keywords:        string[];
    entities:        Array<{ value: string; type: string }>;
    matchedRules:    string[];
    matchedAction:   string;
    matchedDomain:   string;
    primaryReason:   string;
    warnings:        string[];
    analysisMs:      number;
    analysedAt:      string;  // ISO 8601
}

/**
 * Serialisable candidate pipeline summary, safe to post to the webview.
 * Derived from CandidateStatistics.
 */
export interface CandidatePipelineSummaryState {
    providersExecuted:          number;
    candidatesRetrieved:        number;
    duplicatesRemoved:          number;
    mergedCandidates:           number;
    averageRetrievalConfidence: number;
    perProviderCounts:          Readonly<Record<string, number>>;
    totalTimeMs:                number;
    ranAt:                      string;  // ISO 8601
}

/**
 * Serialisable context package summary, safe to post to the webview.
 * Derived from ContextPackage.summary + ContextPackage.statistics.
 */
export interface ContextPackageSummaryState {
    filesSelected:      number;
    filesExcluded:      number;
    /** Percentage of evaluated files that were included. */
    coveragePct:        number;
    /** Multi-factor quality score (0-100). */
    qualityScore:       number;
    estimatedTokens:    number;
    tokenBudget:        number;
    tokenBudgetUsedPct: number;
    /** Sample of excluded files (max 5) for dashboard display. */
    topExcluded: Array<{ relativePath: string; reason: string }>;
    assembledAt:        string;  // ISO 8601
    elapsedMs:          number;
}

/**
 * Serialisable explainability summary, safe to post to the webview.
 * Derived from ExplanationResult.
 */
export interface ExplainabilitySummaryState {
    topFile:        string | null;
    topConfidence:  number;
    topReasons:     Array<{ category: string; reason: string; confidence: number; evidence: string }>;
    shortSummary:   string;
    filesExplained: number;
    reasonCount:    number;
    generationMs:   number;
    generatedAt:    string;  // ISO 8601
}

/**
 * Serialisable Smart Context Generation summary, safe to post to the webview.
 * Derived from SmartContextResult.
 */
export interface SmartContextSummaryState {
    filesProcessed:        number;
    methodsIncluded:       number;
    dependenciesIncluded:  number;
    configItemsIncluded:   number;
    estimatedTokensBefore: number;
    estimatedTokensAfter:  number;
    tokenReductionPct:     number;
    qualityScore:          number;          // 0–100, informational only
    qualityRecommendations: string[];       // top 3
    generationMs:          number;
    generatedAt:           string;          // ISO 8601
}

/**
 * Serialisable Pipeline Validation summary, safe to post to the webview.
 * Derived from PipelineValidationResult.  Read-only diagnostics only.
 */
export interface PipelineValidationSummaryState {
    healthScore:     number;     // 0–100
    healthLabel:     string;     // 'Excellent' | 'Good' | 'Fair' | 'Poor' | 'Critical'
    stageCount:      number;
    successCount:    number;
    warningCount:    number;
    errorCount:      number;
    skippedCount:    number;
    totalMs:         number;
    cacheHitRatio:   number;     // 0–100
    recommendations: string[];   // top 5 messages
    issues:          Array<{ stage: string; severity: string; message: string }>;
    validatedAt:     string;     // ISO 8601
}

/** Serialisable dependency graph snapshot, safe to post to the webview. */
export interface DependencyGraphSummary {
    totalNodes:                 number;
    totalEdges:                 number;
    totalClasses:               number;
    totalInterfaces:            number;
    totalNamespaces:            number;
    totalFiles:                 number;
    totalConfigFiles:           number;
    averageDependenciesPerNode: number;
    /** Maximum BFS depth from any source node. */
    graphDepth:                 number;
    /** Number of distinct cycles detected in the graph. */
    cycleCount:                 number;
    /** Number of nodes with no edges at all. */
    isolatedNodeCount:          number;
    mostConnected: {
        label:        string;
        type:         string;
        relativePath: string;
        totalEdges:   number;
    } | null;
    builtAt:   string;  // ISO 8601
    elapsedMs: number;
}

/**
 * Serialisable workspace health snapshot for the Workspace Health dashboard section.
 * Emitted by GenerateCopilotPromptCommand after the prerequisite validation pass.
 */
export interface WorkspaceHealthSummary {
    /** Current freshness status. */
    status:             WorkspaceStatus;
    /** True when the file-set has changed since the last index build. */
    changed:            boolean;
    /** True when no rebuild was required (fingerprint matched). */
    cacheHit:           boolean;
    /** True when the semantic index was determined to be stale. */
    indexStale:         boolean;
    /** True when the dependency graph was determined to be stale. */
    graphStale:         boolean;
    /** ISO 8601 timestamp of the last validation, or null if never validated. */
    lastValidatedAt:    string | null;
    /** ISO 8601 timestamp of the last successful index build, or null. */
    lastIndexBuiltAt:   string | null;
    /** ISO 8601 timestamp of the last successful graph build, or null. */
    lastGraphBuiltAt:   string | null;
    /** Lightweight fingerprint of the workspace at validation time. */
    fingerprint: {
        workspaceRoot:   string;
        fileCount:       number;
        checksum:        string;
        pipelineVersion: string;
    } | null;
    /** Wall-clock duration of the validation scan in milliseconds. */
    validationMs:       number;
    /** Total rebuilds triggered by the auto-setup layer this session. */
    refreshCount:       number;
    /** Total cache hits recorded this session. */
    cacheHitCount:      number;
    /** ISO 8601 timestamp when this summary was recorded. */
    validatedAt:        string;
}

/**
 * Serialisable auto-setup (zero-manual-setup) timing summary.
 * Emitted by GenerateCopilotPromptCommand before the main pipeline runs.
 */
export interface AutoSetupSummary {
    /** True when the semantic index already existed and was reused. */
    indexCacheHit:  boolean;
    /** Build duration in ms; 0 when indexCacheHit is true. */
    indexBuildMs:   number;
    /** True when the dependency graph already existed and was reused. */
    graphCacheHit:  boolean;
    /** Build duration in ms; 0 when graphCacheHit is true. */
    graphBuildMs:   number;
    /** ISO 8601 timestamp of when the setup phase completed. */
    completedAt:    string;
}

/**
 * Serialisable Copilot prompt generation summary, safe to post to the webview.
 * Derived from CopilotPromptResult.
 */
export interface CopilotSummaryState {
    style:               string;
    target:              string;
    estimatedTokens:     number;
    estimatedCharacters: number;
    sectionCount:        number;
    tokenReductionPct:   number;
    budgetUsagePct:      number;
    generationMs:        number;
    copied:              boolean;
    exportFormat:        string | null;
    generatedAt:         string;  // ISO 8601
}

/**
 * Serialisable one-click workflow outcome for the Copilot Integration section.
 * Emitted by GenerateCopilotPromptCommand after the full one-click sequence.
 */
export interface CopilotOneClickSummary {
    /** Always true — the prompt was generated to reach this point. */
    promptGenerated:   boolean;
    /** Whether the prompt was automatically copied or requires manual action. */
    clipboardStatus:   'Copied' | 'Manual' | 'Disabled' | 'Failed';
    /** Whether GitHub Copilot Chat was found in the VS Code extension registry. */
    copilotStatus:     'Installed' | 'NotInstalled';
    /** Outcome of the attempt to open the Copilot Chat panel. */
    chatLaunchStatus:  'Success' | 'Failed' | 'Skipped';
    /** Overall workflow state. */
    workflowStatus:    'Ready' | 'Completed';
    /** Wall-clock ms spent generating the Copilot prompt itself. */
    generationMs:      number;
    /** Wall-clock ms spent writing to the clipboard; 0 when not copied. */
    clipboardMs:       number;
    /** Wall-clock ms spent attempting to open Copilot Chat; 0 when skipped. */
    chatLaunchMs:      number;
    /** ISO 8601 timestamp when this summary was recorded. */
    completedAt:       string;
}

/**
 * Overall run status for the Generate Copilot Prompt one-click workflow.
 * Sprint 3.4.2.4 – Workflow Status dashboard card.
 */
export type WorkflowRunStatus = 'Idle' | 'Running' | 'Completed' | 'Failed';

/**
 * Serialisable workflow status summary for the dashboard Workflow Status card.
 * Recorded at the end of each GenerateCopilotPromptCommand run.
 */
export interface WorkflowStatusSummary {
    /** Human-readable label for the last recorded workflow step. */
    currentStep:          string;
    /** Overall run status. */
    status:               WorkflowRunStatus;
    /** Total wall-clock ms for the entire workflow run. */
    totalWorkflowMs:      number;
    /** ISO 8601 timestamp of the last successful completion; null if never run. */
    lastSuccessfulRunAt:  string | null;
    /** Workspace freshness string as reported by WorkspaceStateService. */
    workspaceFreshness:   string;
    /** ISO 8601 timestamp when the last run started. */
    startedAt:            string | null;
    /** ISO 8601 timestamp when the last run ended. */
    completedAt:          string | null;
}

/**
 * Serialisable entity-aware analysis summary, safe to post to the webview.
 * Derived from EntityAnalysisResult.  RC3.4.2.3/RC3.4.2.4.
 */
export interface EntityAnalysisSummaryState {
    entities: Array<{
        value:             string;
        type:              string;
        matchStatus:       string;   // 'Exact' | 'Fuzzy' | 'NotFound'
        relativePath:      string | null;
        symbolName:        string | null;
        similarity:        number;
        boostScore:        number;
        closestMatch:      string | null;
        fallbackUsed:      boolean;
        /** Final relevance score after entity boost was applied. */
        finalScore?:       number;
        /** Original keyword-based relevance score before entity boost. */
        keywordScore?:     number;
        /** Human-readable ranking strategy for this entity. */
        rankingStrategy:   string;  // 'ExactMatch' | 'FuzzyMatch' | 'FallbackSimilarity' | 'NotFound'
    }>;
    exactMatchCount:  number;
    fuzzyMatchCount:  number;
    notFoundCount:    number;
    fallbackMessage:  string | null;
    analysisMs:       number;
    analysedAt:       string;   // ISO 8601
}

/**
 * Serialisable adaptive context budget strategy summary.
 * Derived from ContextBudgetStrategyResult.  Sprint 3.6.
 */
export interface ContextBudgetStrategySummaryState {
    /** Budget mode: 'SingleEntity' | 'MultiEntity' | 'BroadTask'. */
    budgetMode:       string;
    /** Target scope: 'SingleFile' | 'SingleClass' | 'Module' | 'MultiComponent' | 'Workspace'. */
    targetScope:      string;
    /** Maximum files allowed by the selected strategy. */
    filesAllowed:     number;
    /** Files actually selected in the context package. */
    filesSelected:    number;
    /** Token budget applied by the strategy (0 = default). */
    tokenBudget:      number;
    /** Actual tokens used in the context package. */
    actualTokens:     number;
    /** Percentage of budget saved: (budget − actual) / budget × 100. */
    budgetSavedPct:   number;
    /** Primary entity name, or null for broad/multi tasks. */
    entityName:       string | null;
    /** Entity type label, or null when not in SingleEntity mode. */
    entityType:       string | null;
    /** Entity detection confidence 0–100. */
    entityConfidence: number;
    /** How the entity was matched: 'Exact' | 'Fuzzy' | 'None'. */
    matchType:        string;
    /** All entity names (populated for MultiEntity mode). */
    entityNames:      string[];
}

/**
 * Serialisable dependency-aware ranking summary.
 * Derived from Phase 3.7 results.  RC3.6.1.
 */
export interface DependencyRankingSummaryState {
    /** Whether dependency-aware re-ranking was applied for this run. */
    applied:             boolean;
    /** Human-readable target scope label. */
    scope:               string;
    /** Number of files that had their rank changed by role classification. */
    filesReclassified:   number;
    /** Role name → count of files assigned that role. */
    roleDistribution:    Record<string, number>;
    /** Whether a dependency chain was generated and is available. */
    chainAvailable:      boolean;
    /** Number of nodes in the dependency chain (0 when not available). */
    chainNodeCount:      number;
}

export interface DashboardState {
    stats:             DashboardStats;
    history:           HistoryEntry[];
    workspaceAnalysis: WorkspaceAnalysisSummary | null;
    contextBuild:      ContextBuildResult | null;
    /** Null until the user triggers "Build Index" for the first time this session. */
    semanticIndex:     SemanticIndexSummary | null;
    /** Null until the user triggers "Build Graph" for the first time this session. */
    dependencyGraph:   DependencyGraphSummary | null;
    /** Null until the user triggers "Assemble Context" for the first time this session. */
    contextPackage:    ContextPackageSummaryState | null;
    /** Null until the user triggers "Run Pipeline" for the first time this session. */
    candidatePipeline: CandidatePipelineSummaryState | null;
    /** Null until the user triggers "Run AI Pipeline" for the first time this session. */
    aiPipeline: AIPipelineSummaryState | null;
    /** Null until semantic discovery runs as part of the AI Pipeline. */
    semanticDiscovery: SemanticDiscoverySummaryState | null;
    /** Null until feature understanding runs as part of semantic discovery. */
    featureUnderstanding: FeatureUnderstandingSummaryState | null;
    /** Null until the AI Pipeline is run and intent analysis is available. */
    intentAnalysis: IntentAnalysisSummaryState | null;
    /** Null until the AI Pipeline is run and explainability results are available. */
    explainability: ExplainabilitySummaryState | null;
    /** Null until the AI Pipeline is run and smart context generation is available. */
    smartContext: SmartContextSummaryState | null;
    /** Null until the AI Pipeline is run and pipeline validation is available. */
    pipelineValidation: PipelineValidationSummaryState | null;
    /** Null until a Prepare Prompt run records clipboard status. */
    preparedPromptClipboard: PreparedPromptClipboardSummaryState | null;
    /** Null until GenerateCopilotPromptCommand has run successfully. */
    copilotPrompt: CopilotSummaryState | null;
    /**
     * Null until GenerateCopilotPromptCommand has performed its auto-setup
     * phase (index + graph verification / build).
     */
    autoSetup: AutoSetupSummary | null;
    /**
     * Null until the workspace validation pass runs for the first time.
     * Updated on every GenerateCopilotPromptCommand invocation.
     */
    workspaceHealth: WorkspaceHealthSummary | null;
    /**
     * Null until the one-click workflow completes for the first time.
     * Updated on every GenerateCopilotPromptCommand invocation.
     */
    oneClickWorkflow: CopilotOneClickSummary | null;
    /**
     * Null until the first GenerateCopilotPromptCommand run completes.
     * Updated at the end of every invocation with timing and status.
     */
    workflowStatus: WorkflowStatusSummary | null;
    /**
     * Null until the AI pipeline runs a prompt with extractable named entities.
     * Updated on every run that extracts at least one entity.  RC3.4.2.3/RC3.4.2.4.
     */
    entityAnalysis: EntityAnalysisSummaryState | null;
    /**
     * Null until the AI pipeline runs for the first time.
     * Updated on every run.  Sprint 3.6 – Adaptive Context Budget.
     */
    contextBudgetStrategy: ContextBudgetStrategySummaryState | null;
    /**
     * Null until the AI pipeline runs with dependency-aware ranking active.
     * Updated on every run.  RC3.6.1 – Dependency-Aware Context Ranking.
     */
    dependencyRanking: DependencyRankingSummaryState | null;
    /**
     * True while the dashboard onboarding banner should be visible.
     */
    showOnboardingBanner: boolean;
}

// ── Message contracts ────────────────────────────────────────────────────────

/** Messages the extension sends to the webview. */
export type ExtensionMessage =
    | { type: 'init';                    state: DashboardState }
    | { type: 'entryAdded';              entry: HistoryEntry; stats: DashboardStats }
    | { type: 'historyCleared' }
    | { type: 'workspaceUpdated';        result: WorkspaceAnalysisSummary }
    | { type: 'contextBuildCompleted';   result: ContextBuildResult }
    | { type: 'contextBuilding' }
    | { type: 'semanticIndexUpdated';    summary: SemanticIndexSummary }
    | { type: 'semanticIndexing' }
    | { type: 'dependencyGraphUpdated';    summary: DependencyGraphSummary }
    | { type: 'dependencyGraphBuilding' }
    | { type: 'contextPackageAssembled';      summary: ContextPackageSummaryState }
    | { type: 'contextPackageAssembling' }
    | { type: 'candidatePipelineCompleted';    summary: CandidatePipelineSummaryState }
    | { type: 'candidatePipelineRunning' }
    | { type: 'aiPipelineCompleted';            summary: AIPipelineSummaryState }
    | { type: 'aiPipelineRunning' }
    | { type: 'semanticDiscoveryCompleted';      summary: SemanticDiscoverySummaryState }
    | { type: 'featureUnderstandingCompleted';   summary: FeatureUnderstandingSummaryState }
    | { type: 'intentAnalysisCompleted';         summary: IntentAnalysisSummaryState }
    | { type: 'explainabilityCompleted';         summary: ExplainabilitySummaryState }
    | { type: 'smartContextCompleted';            summary: SmartContextSummaryState }
    | { type: 'pipelineValidationCompleted';       summary: PipelineValidationSummaryState }
    | { type: 'preparedPromptClipboardUpdated';     summary: PreparedPromptClipboardSummaryState }
    | { type: 'copilotPromptGenerated';              summary: CopilotSummaryState }
    | { type: 'copilotWorkflowUpdated';              workflow: { copied: boolean; exportFormat: string | null } }
    | { type: 'autoSetupCompleted';                  summary: AutoSetupSummary }
    | { type: 'workspaceHealthUpdated';               summary: WorkspaceHealthSummary }
    | { type: 'oneClickWorkflowCompleted';             summary: CopilotOneClickSummary }
    | { type: 'workflowStatusUpdated';                  summary: WorkflowStatusSummary }
    | { type: 'entityAnalysisCompleted';               summary: EntityAnalysisSummaryState }
    | { type: 'contextBudgetStrategyUpdated';           summary: ContextBudgetStrategySummaryState }
    | { type: 'dependencyRankingUpdated';               summary: DependencyRankingSummaryState };

/** Messages the webview sends to the extension. */
export type WebviewMessage =
    | { type: 'ready' }
    | { type: 'clearHistory' }
    | { type: 'copyEntry';          id: string }
    | { type: 'copyOriginalEntry';  id: string }
    | { type: 'openOptimize' }
    | { type: 'analyzeWorkspace' }
    | { type: 'buildSemanticIndex' }
    | { type: 'buildDependencyGraph' }
    | { type: 'buildContext';       prompt: string }
    | { type: 'assembleContext';           prompt: string; budgetTokens: number }
    | { type: 'runCandidatePipeline';       prompt: string }
    | { type: 'runAIPipeline';               prompt: string; budgetTokens: number }
    | { type: 'dismissOnboardingBanner' };

// ── Store interface ───────────────────────────────────────────────────────────

/**
 * Commands that produce results depend on this interface
 * rather than on DashboardWebviewProvider directly.
 */
export interface IDashboardStore {
    recordOptimization(result: OptimizePromptResult): void;
    recordValidation(report: ValidationReport): void;
    recordWorkspaceAnalysis(result: WorkspaceAnalysisResult): void;
    recordContextBuild(result: ContextBuildResult): void;
    recordSemanticIndex(summary: SemanticIndexSummary): void;
    recordDependencyGraph(summary: DependencyGraphSummary): void;
    recordContextPackage(summary: ContextPackageSummaryState): void;
    recordCandidatePipeline(summary: CandidatePipelineSummaryState): void;
    recordAIPipeline(summary: AIPipelineSummaryState): void;
    recordSemanticDiscovery(summary: SemanticDiscoverySummaryState): void;
    recordFeatureUnderstanding(summary: FeatureUnderstandingSummaryState): void;
    recordIntentAnalysis(summary: IntentAnalysisSummaryState): void;
    recordExplainability(summary: ExplainabilitySummaryState): void;
    recordSmartContext(summary: SmartContextSummaryState): void;
    recordPipelineValidation(summary: PipelineValidationSummaryState): void;
    /** Records clipboard outcome after Prepare Prompt completion. */
    recordPreparedPromptClipboard(summary: PreparedPromptClipboardSummaryState): void;
    recordCopilotPrompt(summary: CopilotSummaryState): void;
    updateCopilotWorkflow(workflow: { copied: boolean; exportFormat: string | null }): void;
    /** Records the zero-manual-setup timing after the prerequisite check completes. */
    recordAutoSetup(summary: AutoSetupSummary): void;
    /** Records the workspace health summary after the validation pass completes. */
    recordWorkspaceHealth(summary: WorkspaceHealthSummary): void;
    /** Records the one-click workflow outcome after the full sequence completes. */
    recordOneClickWorkflow(summary: CopilotOneClickSummary): void;
    /** Records the overall workflow status at the end of each Generate Copilot Prompt run. */
    recordWorkflowStatus(summary: WorkflowStatusSummary): void;
    /** Records the entity-aware analysis result from Phase 3.5. RC3.4.2.3/RC3.4.2.4. */
    recordEntityAnalysis(summary: EntityAnalysisSummaryState): void;
    /** Records the adaptive context budget strategy result from Phase 3.6. Sprint 3.6. */
    recordContextBudgetStrategy(summary: ContextBudgetStrategySummaryState): void;
    /** Records the dependency-aware ranking result from Phase 3.7. RC3.6.1. */
    recordDependencyRanking(summary: DependencyRankingSummaryState): void;
}
