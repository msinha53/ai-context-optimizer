import { IRelevanceScorer } from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory } from '../../../models/relevance/ScoringCategory';
import { RelevanceContext } from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';
import { IntentType } from '../../../models/intent/IntentType';

const SOURCE_EXTENSIONS = new Set([
    '.ts', '.tsx', '.js', '.jsx', '.cs', '.java', '.go', '.py', '.rb', '.php', '.cpp', '.c', '.h',
]);

export class IntentScorer implements IRelevanceScorer {

    getName(): string { return 'IntentScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Intent; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        const intent = context.intent;
        const fileName = candidate.file.fileName.toLowerCase();
        const relativePath = candidate.file.relativePath.toLowerCase().replace(/\\/g, '/');
        const ext = candidate.file.extension.toLowerCase();
        const isConfigLike =
            context.domainRules.configurationRules.configFileNames.includes(fileName) ||
            context.domainRules.configurationRules.configExtensions.includes(ext);
        const isSource = SOURCE_EXTENSIONS.has(ext);

        if (intent === IntentType.Unknown) {
            return 0;
        }

        if (intent === IntentType.Configuration) {
            return isConfigLike ? 100 : 25;
        }

        if (context.isConfigurationRequest && isConfigLike) {
            return 70;
        }

        const symbolText = (context.fileSymbolMap.get(candidate.file.relativePath) ?? [])
            .map(s => s.name.toLowerCase())
            .join(' ');

        const keywordTerms = context.keywords
            .map(k => k.toLowerCase())
            .filter(k => k.length >= 3);
        const domainTerms = (context.domainAnalysis.detectedDomains[0]?.matchedKeywords ?? [])
            .map(k => k.toLowerCase())
            .filter(k => k.length >= 3);
        const terms = Array.from(new Set([...keywordTerms, ...domainTerms]));

        let exactHits = 0;
        let partialHits = 0;
        for (const term of terms) {
            const segmentHit = relativePath.split('/').includes(term);
            const partialHit = fileName.includes(term) || relativePath.includes(term) || symbolText.includes(term);
            if (segmentHit) {
                exactHits++;
            } else if (partialHit) {
                partialHits++;
            }
        }

        // Avoid broad intent inflation: reward concrete lexical evidence first.
        const weightedHits = exactHits * 2 + partialHits;
        const maxHits = Math.max(1, terms.length * 2);
        const evidenceScore = Math.min(80, Math.round((weightedHits / maxHits) * 80));

        if (isConfigLike) {
            // For non-config requests, configuration files should not dominate.
            return Math.min(10, evidenceScore);
        }

        const hasEvidence = weightedHits > 0;

        if (!hasEvidence) {
            // Small floor for source files keeps deterministic ordering without
            // overwhelming stronger domain/symbol/folder matches.
            return isSource ? 8 : 3;
        }

        if (isSource) {
            const confidenceAdj = Math.round(context.intentConfidence * 0.1);
            return Math.min(100, evidenceScore + 12 + confidenceAdj);
        }

        return Math.min(100, evidenceScore + 5);
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        if (context.intent === IntentType.Unknown) { return null; }
        return `Intent: ${String(context.intent)} (${context.intentConfidence}% confidence)`;
    }
}
