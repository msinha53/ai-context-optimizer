import { RelevanceCandidate } from './RelevanceCandidate';
import { RelevanceScore }     from './RelevanceScore';

/**
 * Detailed scoring breakdown for a single candidate.
 *
 * Provides the full per-scorer and per-category breakdown alongside the
 * aggregated outcome.  Intended for detailed inspection, logging, and
 * future explainability features.
 */
export interface RelevanceBreakdown {
    readonly candidate:   RelevanceCandidate;
    /** Individual scorer outputs, one entry per registered scorer. */
    readonly scores:      RelevanceScore[];
    /** Weighted, normalised final score in the range 0–100. */
    readonly finalScore:  number;
    /**
     * Confidence 0–100, derived from the final score, the fraction of scorers
     * that produced a non-zero result, and dependency strength.
     */
    readonly confidence:  number;
    /** Multi-line human-readable explanation of how the final score was reached. */
    readonly explanation: string;
}
