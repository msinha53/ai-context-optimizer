import { IPipelineBenchmarkService }   from '../../interfaces/pipeline/IPipelineBenchmarkService';
import { AIExecutionStatistics }       from '../../models/orchestrator/AIExecutionStatistics';
import { PipelineBenchmark }           from '../../models/pipeline/PipelineBenchmark';
import { PipelineStage }               from '../../models/pipeline/PipelineStage';
import { PipelineStageResult }         from '../../models/pipeline/PipelineStageResult';
import { PipelinePerformanceSummary }  from '../../models/pipeline/PipelinePerformanceSummary';
import { PipelineExecutionTrace, PipelineTraceStep } from '../../models/pipeline/PipelineExecutionTrace';

/** Maps PipelineStage keys to the corresponding AIExecutionStatistics field names. */
const STAGE_STAT_MAP: Array<{ stage: PipelineStage; getMs: (s: AIExecutionStatistics) => number }> = [
    { stage: PipelineStage.IntentAnalysis,      getMs: s => s.intentAnalysisMs },
    { stage: PipelineStage.KeywordExtraction,   getMs: s => s.keywordExtractionMs },
    { stage: PipelineStage.CandidateGeneration, getMs: s => s.candidateRetrievalMs },
    { stage: PipelineStage.SemanticDiscovery,   getMs: s => s.semanticDiscoveryMs },
    { stage: PipelineStage.RelevanceRanking,    getMs: s => s.rankingMs },
    { stage: PipelineStage.ContextAssembly,     getMs: s => s.contextAssemblyMs },
    { stage: PipelineStage.Explainability,      getMs: s => s.explainabilityMs },
    { stage: PipelineStage.SmartContext,        getMs: s => s.smartContextMs },
];

/** Human-readable labels for each pipeline stage. */
const STAGE_LABELS: Readonly<Record<PipelineStage, string>> = {
    [PipelineStage.IntentAnalysis]:      'Intent Analysis',
    [PipelineStage.KeywordExtraction]:   'Keyword Extraction',
    [PipelineStage.CandidateGeneration]: 'Candidate Generation',
    [PipelineStage.SemanticDiscovery]:   'Semantic Discovery',
    [PipelineStage.RelevanceRanking]:    'Relevance Ranking',
    [PipelineStage.ContextAssembly]:     'Context Assembly',
    [PipelineStage.Explainability]:      'Explainability',
    [PipelineStage.SmartContext]:        'Smart Context',
    [PipelineStage.Export]:              'Export',
};

/**
 * Extracts benchmark and performance data from existing pipeline statistics.
 * Never reruns any pipeline phase.
 */
export class PipelineBenchmarkService implements IPipelineBenchmarkService {

    measureBenchmark(statistics: AIExecutionStatistics, validationMs: number): PipelineBenchmark {
        const stageTimes = STAGE_STAT_MAP.map(e => ({
            stage: e.stage,
            ms:    e.getMs(statistics),
        }));

        let bottleneckStage: PipelineStage | null = null;
        let bottleneckMs = 0;

        for (const { stage, ms } of stageTimes) {
            if (ms > bottleneckMs) {
                bottleneckMs    = ms;
                bottleneckStage = stage;
            }
        }

        return {
            intentAnalysisMs:      statistics.intentAnalysisMs,
            keywordExtractionMs:   statistics.keywordExtractionMs,
            candidateGenerationMs: statistics.candidateRetrievalMs,
            semanticDiscoveryMs:   statistics.semanticDiscoveryMs,
            relevanceRankingMs:    statistics.rankingMs,
            contextAssemblyMs:     statistics.contextAssemblyMs,
            explainabilityMs:      statistics.explainabilityMs,
            smartContextMs:        statistics.smartContextMs,
            validationMs,
            totalPipelineMs:       statistics.totalMs,
            bottleneckStage,
            bottleneckMs,
        };
    }

    buildPerformanceSummary(stageResults: PipelineStageResult[]): PipelinePerformanceSummary {
        const completed = stageResults.filter(r => r.status !== 'skipped');

        if (completed.length === 0) {
            return {
                avgPhaseMs: 0, maxPhaseMs: 0, minPhaseMs: 0,
                slowestPhase: null, fastestPhase: null,
                totalMs: 0, phasesCompleted: 0,
            };
        }

        const times = completed.map(r => ({ stage: r.stage, ms: r.executionMs }));
        const maxEntry = times.reduce((a, b) => b.ms > a.ms ? b : a);
        const minEntry = times.reduce((a, b) => b.ms < a.ms ? b : a);
        const total    = times.reduce((sum, t) => sum + t.ms, 0);

        return {
            avgPhaseMs:      total / times.length,
            maxPhaseMs:      maxEntry.ms,
            minPhaseMs:      minEntry.ms,
            slowestPhase:    maxEntry.stage,
            fastestPhase:    minEntry.stage,
            totalMs:         total,
            phasesCompleted: completed.length,
        };
    }

    buildExecutionTrace(
        stageResults:      PipelineStageResult[],
        pipelineStartedAt: string,
        pipelineId:        string,
    ): PipelineExecutionTrace {
        let offset = 0;
        const steps: PipelineTraceStep[] = stageResults.map(r => {
            const start = offset;
            const end   = start + r.executionMs;
            offset      = end;
            return {
                stage:      r.stage,
                label:      STAGE_LABELS[r.stage] ?? r.stage,
                startMs:    start,
                endMs:      end,
                durationMs: r.executionMs,
                status:     r.status,
            };
        });

        return {
            steps,
            totalMs:    offset,
            startedAt:  pipelineStartedAt,
            pipelineId,
        };
    }
}
