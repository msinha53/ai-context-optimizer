/**
 * Per-run timing and volume metrics for a single intent analysis pass.
 */
export interface IntentStatistics {
    /** Wall-clock time for the complete analysis pass (ms). */
    readonly analysisMs:        number;
    /** Number of raw tokens received before stop-word filtering. */
    readonly tokensAnalyzed:    number;
    /** Total number of rules evaluated (intent + technology + operation). */
    readonly rulesEvaluated:    number;
    /** Number of rules that produced at least one keyword match. */
    readonly matchedRules:      number;
    /** Number of tokens that were expanded via the synonym map. */
    readonly synonymsExpanded:  number;
    /** Number of tokens removed by the stop-word filter. */
    readonly stopWordsFiltered: number;
    /** Number of named entities extracted from the prompt. */
    readonly entitiesExtracted: number;
}
