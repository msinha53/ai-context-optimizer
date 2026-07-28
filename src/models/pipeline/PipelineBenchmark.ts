import { PipelineStage } from './PipelineStage';

/**
 * Timing measurements for each phase of the pipeline, sourced from
 * AIExecutionStatistics.  Never reruns any phase.
 */
export interface PipelineBenchmark {
    readonly intentAnalysisMs:      number;
    readonly keywordExtractionMs:   number;
    readonly candidateGenerationMs: number;
    readonly semanticDiscoveryMs:   number;
    readonly relevanceRankingMs:    number;
    readonly contextAssemblyMs:     number;
    readonly explainabilityMs:      number;
    readonly smartContextMs:        number;
    readonly validationMs:          number;
    readonly totalPipelineMs:       number;
    /**
     * The single slowest stage by wall-clock time.
     * Null if no timing data is available.
     */
    readonly bottleneckStage:       PipelineStage | null;
    readonly bottleneckMs:          number;
}
