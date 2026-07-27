import { RelevanceCandidate } from './RelevanceCandidate';
import { RelevanceScore }     from './RelevanceScore';

/**
 * The top-level result returned by the RelevanceEngine for a single candidate.
 *
 * Surfaces everything a caller needs:
 *   - which file was scored (candidate)
 *   - how relevant it is (finalScore, confidence)
 *   - why (scores, explanation)
 *
 * Results from RelevanceEngine.score() are sorted descending by finalScore.
 */
export interface ScoringResult {
    readonly candidate:   RelevanceCandidate;
    /** Weighted, normalised relevance score 0–100. */
    readonly finalScore:  number;
    /** Per-scorer breakdown. */
    readonly scores:      RelevanceScore[];
    /**
     * Confidence estimate 0–100. Reflects how many scorers contributed
     * (breadth), how strong the dependency signal was, and the magnitude
     * of the final score.
     */
    readonly confidence:  number;
    /**
     * Human-readable explanation suitable for display in the dashboard or IDE.
     * Example:
     *   Keyword Match ........ 28
     *   Dependency Match ..... 31
     *   Symbol Match ......... 14
     *   Configuration ........ 5
     *   ──────────────────────────
     *   Final Score .......... 78
     *   Confidence ........... 94%
     */
    readonly explanation: string;
}
