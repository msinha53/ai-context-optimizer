/**
 * Identifies each distinct stage in the AI relevance pipeline.
 * Used as keys for validation results, benchmarks, traces, and diagnostics.
 */
export enum PipelineStage {
    IntentAnalysis      = 'IntentAnalysis',
    KeywordExtraction   = 'KeywordExtraction',
    CandidateGeneration = 'CandidateGeneration',
    SemanticDiscovery   = 'SemanticDiscovery',
    RelevanceRanking    = 'RelevanceRanking',
    Explainability      = 'Explainability',
    SmartContext        = 'SmartContext',
    ContextAssembly     = 'ContextAssembly',
    Export              = 'Export',
}
