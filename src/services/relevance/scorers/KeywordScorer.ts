import { IRelevanceScorer }  from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory }   from '../../../models/relevance/ScoringCategory';
import { RelevanceContext }  from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

/**
 * Scores a candidate by matching query keywords against its relative path
 * (both the directory segments and the file name stem).
 *
 * Score rationale:
 *   - A file whose path contains more of the query keywords is more likely
 *     to be related to the prompt.
 *   - Directory matches count as partial hits; filename-stem matches count
 *     as full hits so that a file named after the topic ranks highest.
 *   - Score = (2 × stemHits + dirHits) / (2 × keywords.length) × 100, capped at 100.
 */
export class KeywordScorer implements IRelevanceScorer {

    getName(): string { return 'KeywordScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Intent; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        if (context.keywords.length === 0) { return 0; }

        const normalised = candidate.file.relativePath.toLowerCase().replace(/\\/g, '/');
        const lastSlash  = normalised.lastIndexOf('/');
        const stemRaw    = lastSlash >= 0 ? normalised.slice(lastSlash + 1) : normalised;
        // Remove extension from stem
        const dotIdx     = stemRaw.lastIndexOf('.');
        const stem       = dotIdx >= 0 ? stemRaw.slice(0, dotIdx) : stemRaw;
        const dirPart    = lastSlash >= 0 ? normalised.slice(0, lastSlash) : '';

        let stemHits = 0;
        let dirHits  = 0;

        for (const kw of context.keywords) {
            if (stem.includes(kw)) {
                stemHits++;
            } else if (dirPart.includes(kw)) {
                dirHits++;
            }
        }

        const weightedHits = 2 * stemHits + dirHits;
        const maxPossible  = 2 * context.keywords.length;

        return Math.min(100, Math.round((weightedHits / maxPossible) * 100));
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        if (context.keywords.length === 0) { return null; }
        const pathLower = candidate.file.relativePath.toLowerCase();
        const hits = context.keywords.filter(k => pathLower.includes(k)).slice(0, 4);
        if (hits.length === 0) { return null; }
        const intentLabel = String(context.intent ?? 'Unknown');
        return `Intent ${intentLabel}: matched prompt terms ${hits.join(', ')}`;
    }
}
