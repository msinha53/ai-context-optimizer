import { IRelevanceScorer }  from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory }   from '../../../models/relevance/ScoringCategory';
import { RelevanceContext }  from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

/**
 * Scores a candidate based on how many query keywords appear in the names
 * of symbols (classes, interfaces, methods, functions) defined in the file.
 *
 * Score rationale:
 *   - If a file defines a class or method named after a keyword in the query
 *     it is almost certainly relevant.
 *   - Each unique keyword that matches at least one symbol counts once.
 *   - Score = (unique matching keywords / total keywords) × 100.
 *   - Returns 0 when no index is available or the file has no symbols.
 */
export class SymbolScorer implements IRelevanceScorer {

    getName(): string { return 'SymbolScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Symbol; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        const symbols = context.fileSymbolMap.get(candidate.file.relativePath);
        if (!symbols || symbols.length === 0) { return 0; }

        const terms = new Set<string>(context.keywords);
        for (const signal of context.domainAnalysis.symbolSignals) {
            terms.add(signal);
        }
        if (terms.size === 0) { return 0; }

        // Pre-lowercase all symbol names for case-insensitive matching
        const symbolLabels = symbols.map(s => s.name.toLowerCase());

        let matchingKeywords = 0;
        for (const kw of terms) {
            if (symbolLabels.some(label => label.includes(kw))) {
                matchingKeywords++;
            }
        }

        return Math.min(100, Math.round((matchingKeywords / terms.size) * 100));
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        const symbols = context.fileSymbolMap.get(candidate.file.relativePath) ?? [];
        if (symbols.length === 0) { return null; }

        const terms = [
            ...context.keywords,
            ...context.domainAnalysis.symbolSignals,
        ];
        const matched = symbols
            .map(s => s.name)
            .filter(n => terms.some(t => n.toLowerCase().includes(t.toLowerCase())))
            .slice(0, 3);

        if (matched.length === 0) { return null; }
        return `Symbol match: ${matched.join(', ')}`;
    }
}
