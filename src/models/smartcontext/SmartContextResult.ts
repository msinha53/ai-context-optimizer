import { SmartContextFile }         from './SmartContextFile';
import { SmartContextRequest }       from './SmartContextRequest';
import { SmartContextSummary }       from './SmartContextSummary';
import { SmartContextStatistics }    from './SmartContextStatistics';
import { SmartContextQualityScore }  from './SmartContextQualityScore';

/**
 * Complete output of a single SmartContextGenerationService.generate() call.
 *
 * Contains per-file compact representations, aggregate summary, quality score,
 * and performance statistics.
 */
export interface SmartContextResult {
    /** The request that produced this result. */
    readonly request:      SmartContextRequest;
    /** Per-file compact context representations, ordered by relevance. */
    readonly files:        SmartContextFile[];
    /** Aggregate metrics across all files. */
    readonly summary:      SmartContextSummary;
    /** Performance and size statistics. */
    readonly statistics:   SmartContextStatistics;
    /**
     * Informational quality score.
     * Does NOT affect ranking, scoring, or candidate selection.
     */
    readonly qualityScore: SmartContextQualityScore;
    /** ISO 8601 timestamp when generation completed. */
    readonly generatedAt:  string;
}
