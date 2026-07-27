import { AIExecutionStatistics }     from '../../models/orchestrator/AIExecutionStatistics';
import { PipelineBenchmark }         from '../../models/pipeline/PipelineBenchmark';
import { PipelineStageResult }       from '../../models/pipeline/PipelineStageResult';
import { PipelinePerformanceSummary } from '../../models/pipeline/PipelinePerformanceSummary';
import { PipelineExecutionTrace }    from '../../models/pipeline/PipelineExecutionTrace';

/**
 * Extracts benchmark and performance data from existing pipeline statistics.
 * Never reruns any pipeline phase.
 */
export interface IPipelineBenchmarkService {
    /**
     * Extracts benchmark metrics from AIExecutionStatistics.
     * All timing data is read from existing measurements.
     *
     * @param statistics - Timing statistics from the orchestrator run.
     * @param validationMs - Time spent in the validation phase.
     */
    measureBenchmark(statistics: AIExecutionStatistics, validationMs: number): PipelineBenchmark;

    /**
     * Builds aggregated performance statistics from stage results.
     */
    buildPerformanceSummary(stageResults: PipelineStageResult[]): PipelinePerformanceSummary;

    /**
     * Reconstructs the execution trace from stage results and pipeline start time.
     *
     * @param stageResults       - Ordered list of per-stage validation results.
     * @param pipelineStartedAt  - ISO 8601 timestamp of pipeline start.
     * @param pipelineId         - Stable identifier for this run.
     */
    buildExecutionTrace(
        stageResults:      PipelineStageResult[],
        pipelineStartedAt: string,
        pipelineId:        string,
    ): PipelineExecutionTrace;
}
