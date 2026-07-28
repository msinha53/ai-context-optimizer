import { AIRequest }            from './AIRequest';
import { AIExecutionStatistics } from './AIExecutionStatistics';
import { Candidate }            from '../candidates/Candidate';
import { ScoringResult }        from '../relevance/ScoringResult';
import { ContextPackage }       from '../context/ContextPackage';
import { IntentAnalysis }       from '../intent/IntentAnalysis';
import { ExplanationResult }    from '../explainability/ExplanationResult';
import { SmartContextResult }        from '../smartcontext/SmartContextResult';
import { PipelineValidationResult }  from '../pipeline/PipelineValidationResult';
import { CopilotPromptResult }       from '../copilot/CopilotPromptResult';
import { CopilotPromptStatistics }   from '../copilot/CopilotPromptStatistics';
import { CopilotWorkflowSummary }    from '../copilot/CopilotWorkflowSummary';
import { EntityAnalysisResult }      from '../relevance/EntityMatchResult';
import { PipelineDiagnosticsReport } from './PipelineDiagnosticsReport';
import { ContextBudgetStrategyResult } from '../context/ContextBudgetStrategyResult';
import { FileRole }                  from '../relevance/FileRole';
import { DependencyChainResult }     from '../context/DependencyChain';
import { SemanticDiscoveryResult }   from '../semantic/SemanticDiscoveryResult';

/**
 * The complete output of a single AIRelevanceOrchestrator.run() call.
 *
 * Every intermediate product is preserved so consumers can inspect each
 * pipeline stage independently or feed the output into downstream tooling.
 */
export interface AIResponse {
    /** Original request that produced this response. */
    readonly request:          AIRequest;
    /** Full intent analysis result from Phase 0. Null only on internal error. */
    readonly intentAnalysis:   IntentAnalysis | null;
    /** Stop-word-filtered tokens extracted from the prompt. */
    readonly keywords:         string[];
    /** Merged, deduplicated candidates from all registered providers. */
    readonly candidates:       Candidate[];
    /** Semantic expansion candidates discovered before ranking. */
    readonly semanticDiscovery: SemanticDiscoveryResult | null;
    /** Candidates scored and sorted descending by finalScore. */
    readonly rankedCandidates: ScoringResult[];
    /** Token-budgeted context package assembled from ranked candidates. */
    readonly contextPackage:   ContextPackage;
    /** Per-phase timing and size metrics for this run. */
    readonly statistics:       AIExecutionStatistics;
    /** Explanation of why each context file was selected. Null only on internal error. */
    readonly explanationResult: ExplanationResult | null;
    /** Compact AI-optimised context generated from the assembled files. Null only on internal error. */
    readonly smartContext:           SmartContextResult | null;
    /** Read-only pipeline validation diagnostics from Phase 7. Null only on internal error. */
    readonly pipelineValidation:     PipelineValidationResult | null;
    /** Generated Copilot prompt from the integration layer. Null until GenerateCopilotPromptCommand runs. */
    readonly copilotPrompt:          CopilotPromptResult | null;
    /** Token and size metrics for the generated Copilot prompt. */
    readonly copilotStatistics:      CopilotPromptStatistics | null;
    /** Lifecycle tracking (copy, export status) for the generated Copilot prompt. */
    readonly copilotWorkflow:        CopilotWorkflowSummary | null;
    /**
     * Entity-aware match analysis from Phase 3.5.
     * Null when no named entities were extracted from the prompt.
     */
    readonly entityAnalysis:         EntityAnalysisResult | null;
    /**
     * Adaptive context budget strategy selected for this pipeline run (Phase 3.6).
     * Null only on internal error.
     */
    readonly contextBudgetStrategy:  ContextBudgetStrategyResult | null;
    /**
     * File role map produced by Phase 3.7 (DependencyAwareRanker).
     * Maps relativePath → FileRole for every file in the context package.
     * Null when Phase 3.7 did not run (non-SingleClass scope or error).
     */
    readonly fileRoles:               ReadonlyMap<string, FileRole> | null;
    /**
     * Compact depth-1 dependency chain rooted at the primary entity.
     * Built by Phase 3.7.  Null when not in SingleClass scope.
     */
    readonly dependencyChain:         DependencyChainResult | null;
    /** Semantic version of the orchestration pipeline that produced this result. */
    readonly pipelineVersion:        string;
    /** ISO 8601 timestamp when the pipeline completed. */
    readonly ranAt:                  string;
    /**
     * Detailed diagnostics report for this pipeline run.
     * Populated by the orchestrator for every successful run.
     */
    readonly diagnostics:            PipelineDiagnosticsReport | null;
}
