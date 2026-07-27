import { IRelevanceScorer } from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory } from '../../../models/relevance/ScoringCategory';
import { RelevanceContext } from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

export class TechnologyScorer implements IRelevanceScorer {

    getName(): string { return 'TechnologyScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Technology; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        if (!context.detectedTechnologies || context.detectedTechnologies.length === 0) {
            return 0;
        }

        const pathLower = candidate.file.relativePath.toLowerCase();
        const symbols = context.fileSymbolMap.get(candidate.file.relativePath) ?? [];
        const symbolText = symbols.map(s => s.name.toLowerCase()).join(' ');

        let totalScore = 0;
        let matchedRules = 0;

        for (const tech of context.detectedTechnologies) {
            const rule = context.domainRules.technologyBoosts.find(
                r => r.technology.toLowerCase() === tech.toLowerCase(),
            );
            if (!rule) { continue; }

            let signalScore = 0;
            const patternHit = rule.filePatterns.some(p => pathLower.includes(p));
            const folderHit = rule.folderHints.some(f => pathLower.includes('/' + f + '/') || pathLower.includes('\\' + f + '\\') || pathLower.includes(f + '/'));
            const symbolHit = rule.symbolHints.some(s => symbolText.includes(s));

            if (patternHit) { signalScore += 45; }
            if (folderHit) { signalScore += 30; }
            if (symbolHit) { signalScore += 25; }

            if (signalScore > 0) {
                matchedRules++;
                totalScore += Math.min(100, signalScore);
            }
        }

        if (matchedRules === 0) { return 0; }
        return Math.min(100, Math.round(totalScore / matchedRules));
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        if (!context.detectedTechnologies || context.detectedTechnologies.length === 0) {
            return null;
        }

        const pathLower = candidate.file.relativePath.toLowerCase();
        const matched: string[] = [];
        for (const tech of context.detectedTechnologies) {
            const rule = context.domainRules.technologyBoosts.find(
                r => r.technology.toLowerCase() === tech.toLowerCase(),
            );
            if (!rule) { continue; }
            if (rule.filePatterns.some(p => pathLower.includes(p)) || rule.folderHints.some(f => pathLower.includes(f))) {
                matched.push(tech);
            }
        }

        if (matched.length === 0) { return null; }
        return `Technology: ${matched.slice(0, 3).join(', ')}`;
    }
}
