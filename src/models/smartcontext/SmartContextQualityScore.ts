/**
 * Aggregate quality score for a SmartContextResult.
 *
 * This score is INFORMATIONAL ONLY.
 * It must not affect relevance scoring, ranking, or candidate selection.
 *
 * Coverage metrics are percentages (0–100).
 * Overall score is a weighted average of all coverage dimensions.
 */
export interface SmartContextQualityScore {
    /**
     * Weighted average of all coverage dimensions (0–100).
     * Weights: intent=25%, technology=20%, method=15%,
     *          dependency=15%, configuration=10%, dedup=5%, tokens=10%.
     */
    readonly overall:               number;
    /** % of intent keywords present in included files. */
    readonly intentCoverage:        number;
    /** % of detected technologies reflected in included files. */
    readonly technologyCoverage:    number;
    /** % of files that have at least one method section. */
    readonly methodCoverage:        number;
    /** % of files that have at least one dependency section. */
    readonly dependencyCoverage:    number;
    /** % of configuration files that have a configuration section. */
    readonly configurationCoverage: number;
    /** Score reflecting duplicate section elimination (100 = perfect, no duplication). */
    readonly duplicateReduction:    number;
    /** Token reduction % mapped to 0–100 (e.g. 42% reduction → score 42). */
    readonly tokenReduction:        number;
    /** Actionable, human-readable recommendations (max 5). */
    readonly recommendations:       string[];
    /** Per-section-type quality sub-scores. */
    readonly perSectionScores:      Readonly<Record<string, number>>;
}
