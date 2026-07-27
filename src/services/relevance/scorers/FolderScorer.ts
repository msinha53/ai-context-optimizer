import { IRelevanceScorer } from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory } from '../../../models/relevance/ScoringCategory';
import { RelevanceContext } from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

export class FolderScorer implements IRelevanceScorer {

    getName(): string { return 'FolderScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Folder; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        const folderSignals = context.domainAnalysis.folderSignals;
        if (!folderSignals || folderSignals.length === 0) { return 0; }

        const normalized = candidate.file.relativePath.toLowerCase().replace(/\\/g, '/');
        const segments = normalized.split('/');

        let exactHits = 0;
        let partialHits = 0;
        for (const signal of folderSignals) {
            if (segments.includes(signal)) {
                exactHits++;
                continue;
            }
            if (normalized.includes('/' + signal + '/')) {
                partialHits++;
            }
        }

        const weightedHits = exactHits * 2 + partialHits;
        const max = Math.max(1, folderSignals.length * 2);
        return Math.min(100, Math.round((weightedHits / max) * 100));
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        const folderSignals = context.domainAnalysis.folderSignals;
        if (!folderSignals || folderSignals.length === 0) { return null; }

        const normalized = candidate.file.relativePath.toLowerCase().replace(/\\/g, '/');
        const matched = folderSignals.filter(s => normalized.includes('/' + s + '/') || normalized.endsWith('/' + s));
        if (matched.length === 0) { return null; }

        return `Folder match: ${matched.slice(0, 3).join(', ')}`;
    }
}
