import { IRelevanceScorer } from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory } from '../../../models/relevance/ScoringCategory';
import { RelevanceContext } from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

export class DomainScorer implements IRelevanceScorer {

    getName(): string { return 'DomainScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Domain; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        if (context.domainAnalysis.primaryDomain === 'Unknown') {
            return 0;
        }

        const relativePath = candidate.file.relativePath.toLowerCase();
        const symbols = context.fileSymbolMap.get(candidate.file.relativePath) ?? [];
        const symbolText = symbols.map(s => s.name.toLowerCase()).join(' ');

        const keywordHits = context.domainAnalysis.keywordSignals
            .filter(k => relativePath.includes(k) || symbolText.includes(k));
        const folderHits = context.domainAnalysis.folderSignals
            .filter(f => relativePath.includes('/' + f + '/') || relativePath.includes('\\' + f + '\\') || relativePath.endsWith('/' + f) || relativePath.includes(f + '/'));
        const symbolHits = context.domainAnalysis.symbolSignals
            .filter(s => symbolText.includes(s));

        const keywordScore = context.domainAnalysis.keywordSignals.length > 0
            ? Math.min(45, Math.round((keywordHits.length / context.domainAnalysis.keywordSignals.length) * 45))
            : 0;
        const folderScore = context.domainAnalysis.folderSignals.length > 0
            ? Math.min(35, Math.round((folderHits.length / context.domainAnalysis.folderSignals.length) * 35))
            : 0;
        const symbolScore = context.domainAnalysis.symbolSignals.length > 0
            ? Math.min(20, Math.round((symbolHits.length / context.domainAnalysis.symbolSignals.length) * 20))
            : 0;

        const confidenceFactor = Math.max(0.3, context.domainAnalysis.primaryDomainConfidence / 100);
        return Math.min(100, Math.round((keywordScore + folderScore + symbolScore) * confidenceFactor));
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        if (context.domainAnalysis.primaryDomain === 'Unknown') { return null; }
        return `Domain: ${context.domainAnalysis.primaryDomain} (${context.domainAnalysis.primaryDomainConfidence}% confidence)`;
    }
}
