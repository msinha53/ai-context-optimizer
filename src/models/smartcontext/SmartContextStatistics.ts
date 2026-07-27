/**
 * Per-phase timing and volume metrics for a single SmartContextGenerationService run.
 *
 * All durations are wall-clock milliseconds.
 */
export interface SmartContextStatistics {
    readonly generationMs:          number;
    /** Number of ISmartContextGenerator implementations that were executed. */
    readonly generatorsExecuted:    number;
    readonly filesProcessed:        number;
    readonly sectionsGenerated:     number;
    /** True if every requested file was served from the cache. */
    readonly cacheHit:              boolean;
    /** Sum of original token estimates from the Context Assembly phase. */
    readonly estimatedTokensBefore: number;
    /** Sum of smart-context section token estimates after generation. */
    readonly estimatedTokensAfter:  number;
    /** Token reduction percentage (0–100). */
    readonly tokenReductionPct:     number;
    /** Wall-clock time per generator ID, in milliseconds. */
    readonly perGeneratorMs:        Readonly<Record<string, number>>;
}
