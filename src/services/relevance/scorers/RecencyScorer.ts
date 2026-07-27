import { IRelevanceScorer }  from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory }   from '../../../models/relevance/ScoringCategory';
import { RelevanceContext }  from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

// ── Score tiers (days since last modification) ────────────────────────────────
//   ≤  1 day   → 100
//   ≤  3 days  →  85
//   ≤  7 days  →  65
//   ≤ 14 days  →  45
//   ≤ 30 days  →  30
//   ≤ 90 days  →  15
//    > 90 days →   5

const TIERS: Array<{ maxDays: number; score: number }> = [
    { maxDays:  1, score: 100 },
    { maxDays:  3, score:  85 },
    { maxDays:  7, score:  65 },
    { maxDays: 14, score:  45 },
    { maxDays: 30, score:  30 },
    { maxDays: 90, score:  15 },
];
const FALLBACK_SCORE = 5;

/**
 * Scores candidates based on how recently they were last modified.
 *
 * Recently modified files are often the focus of the current work session
 * and therefore more likely to be relevant to any given prompt.
 *
 * The low default weight (5%) means recency acts as a mild tie-breaker
 * rather than a primary signal.
 *
 * Falls back gracefully when `modifiedAt` is missing or unparseable.
 */
export class RecencyScorer implements IRelevanceScorer {

    getName(): string { return 'RecencyScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Recency; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        const modifiedRaw = candidate.file.modifiedAt;
        if (!modifiedRaw) { return FALLBACK_SCORE; }

        const modifiedMs = Date.parse(modifiedRaw);
        if (Number.isNaN(modifiedMs)) { return FALLBACK_SCORE; }

        const contextMs = Date.parse(context.contextCreatedAt);
        if (Number.isNaN(contextMs)) { return FALLBACK_SCORE; }

        const diffDays = (contextMs - modifiedMs) / (1000 * 60 * 60 * 24);
        if (diffDays < 0) { return 100; } // Modified in the future — treat as very recent

        for (const tier of TIERS) {
            if (diffDays <= tier.maxDays) { return tier.score; }
        }

        return FALLBACK_SCORE;
    }

    describeContribution(_context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        return candidate.file.modifiedAt
            ? `Historical relevance: recently modified (${candidate.file.modifiedAt})`
            : null;
    }
}
