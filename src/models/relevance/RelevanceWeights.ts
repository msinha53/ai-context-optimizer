import { ScoringCategory } from './ScoringCategory';

/**
 * Relative weight assigned to each scoring category.
 *
 * Weights are not required to sum to 100; the RelevanceEngine normalises
 * against the sum of weights for categories that have active scorers.
 *
 * Default values (managed by RelevanceWeightsConfig):
 *   Keyword       = 30
 *   Dependency    = 35
 *   Symbol        = 15
 *   FileName      = 10
 *   Configuration = 5
 *   Recency       = 5
 *   Custom        = 0  (user-defined scorers are opt-in)
 */
export type RelevanceWeights = {
    readonly [K in ScoringCategory]: number;
};
