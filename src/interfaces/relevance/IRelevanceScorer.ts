import { ScoringCategory }   from '../../models/relevance/ScoringCategory';
import { RelevanceContext }   from '../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../models/relevance/RelevanceCandidate';

/**
 * A single, focused relevance scoring strategy.
 *
 * Open/Closed Principle — add new scoring behaviour by implementing this
 * interface.  The RelevanceEngine never needs modification when new scorers
 * are registered.
 *
 * Constraints:
 * - MUST return a value in the range 0–100.  Values outside this range
 *   are clamped by the engine.
 * - MUST NOT modify the context or the candidate.
 * - MUST NOT perform file-system or network I/O.
 * - MUST NOT access static mutable state.
 * - Any exception thrown is caught by the engine, logged, and treated as
 *   a score of 0 for that scorer.
 */
export interface IRelevanceScorer {
    /**
     * A stable, human-readable identifier used in explanations and logs.
     * Should be unique within a registered scorer set.
     */
    getName(): string;

    /**
     * Declares which scoring category this scorer belongs to.
     * The engine uses this to apply the correct weight and to group scorers
     * from the same category for averaging.
     */
    getCategory(): ScoringCategory;

    /**
     * Computes a relevance score for the given candidate in the given context.
     *
     * @param context  - Immutable run context built once per scoring pass.
     * @param candidate - The file being evaluated.
     * @returns A number in the range 0–100 (inclusive).
     */
    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number;

    /**
     * Optional short reason describing why this scorer contributed for the candidate.
     * Called only when score > 0. Keep this concise for dashboard/explainability output.
     */
    describeContribution?(context: RelevanceContext, candidate: RelevanceCandidate): string | null;
}
