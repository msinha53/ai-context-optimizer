import { ScoringCategory } from './ScoringCategory';

/**
 * The output of a single scorer for a single candidate.
 *
 * The `contribution` field represents the scorer's share of the final score
 * after applying category averaging and weight normalisation.
 */
export interface RelevanceScore {
    /** Human-readable scorer identifier (e.g. "KeywordScorer"). */
    readonly scorerName:    string;
    readonly category:      ScoringCategory;
    /** Raw 0–100 score produced by the scorer before weighting. */
    readonly rawScore:      number;
    /** The category weight used during normalisation. */
    readonly weight:        number;
    /** Effective contribution to the final score (rawScore × weight / effectiveTotalWeight / groupSize). */
    readonly contribution:  number;
}
