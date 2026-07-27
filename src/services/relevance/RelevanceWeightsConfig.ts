import { ScoringCategory } from '../../models/relevance/ScoringCategory';
import { RelevanceWeights } from '../../models/relevance/RelevanceWeights';

/**
 * Provider and utility class for RelevanceWeights.
 *
 * Centralises all default values so no other service hard-codes weight numbers.
 * Future work: read overrides from VS Code settings via ConfigManager.
 */
export class RelevanceWeightsConfig {

    /**
     * Factory defaults.
     *
     * The numbers are relative; the engine normalises against their sum so
     * they do not need to add up to 100 — but they happen to.
     */
    static readonly DEFAULTS: RelevanceWeights = {
        [ScoringCategory.Intent]:        25,
        [ScoringCategory.Domain]:        25,
        [ScoringCategory.Technology]:    15,
        [ScoringCategory.Symbol]:        15,
        [ScoringCategory.Folder]:        10,
        [ScoringCategory.Dependency]:     5,
        [ScoringCategory.Recency]:        5,
        [ScoringCategory.Keyword]:        0,
        [ScoringCategory.FileName]:       0,
        [ScoringCategory.Configuration]:  0,
        /** Custom scorers are opt-in; set to a positive value to enable them. */
        [ScoringCategory.Custom]:         0,
    };

    /** Returns a shallow copy of the default weights. */
    static getDefaults(): RelevanceWeights {
        return { ...RelevanceWeightsConfig.DEFAULTS };
    }

    /**
     * Returns a new RelevanceWeights object with any overrides applied on top
     * of the defaults.  Non-overridden categories retain their default values.
     */
    static merge(overrides: Partial<RelevanceWeights>): RelevanceWeights {
        return { ...RelevanceWeightsConfig.DEFAULTS, ...overrides };
    }

    /** Returns the weight assigned to the given category. */
    static getWeight(weights: RelevanceWeights, category: ScoringCategory): number {
        return weights[category] ?? 0;
    }

    /**
     * Returns the sum of all weight values.
     * Used by the engine to normalise the weighted average to 0–100.
     */
    static totalWeight(weights: RelevanceWeights): number {
        return (Object.values(weights) as number[]).reduce((s, v) => s + v, 0);
    }

    /**
     * Returns the sum of weights for a specific set of categories.
     * Used by the engine when only a subset of categories has active scorers.
     */
    static partialWeight(weights: RelevanceWeights, categories: ScoringCategory[]): number {
        return categories.reduce((s, c) => s + (weights[c] ?? 0), 0);
    }
}
