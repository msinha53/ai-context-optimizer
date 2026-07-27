import { IRelevanceScorer }  from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory }   from '../../../models/relevance/ScoringCategory';
import { RelevanceContext }  from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

/**
 * Scores a candidate based on keyword presence specifically in the file name
 * stem (without extension), with an accuracy bonus for exact matches.
 *
 * Score rationale:
 *   - Exact stem match for a single keyword: 100.
 *   - Partial / multi-keyword: proportional to the number of keyword hits.
 *   - Deliberately focused on the file name only (not path), complementing
 *     KeywordScorer which also covers directory segments.
 */
export class FileNameScorer implements IRelevanceScorer {

    getName(): string { return 'FileNameScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.FileName; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        const rawName = candidate.file.fileName.toLowerCase();
        const dotIdx  = rawName.lastIndexOf('.');
        const stem    = dotIdx >= 0 ? rawName.slice(0, dotIdx) : rawName;

        if (!context.domainAnalysis.hasSemanticMatch) {
            const entryPoints = context.domainRules.configurationRules.entryPointFileNames;
            if (entryPoints.includes(rawName)) {
                return 100;
            }
        }

        if (context.keywords.length === 0) { return 0; }

        // Exact stem match against any single keyword → maximum score
        if (context.keywords.some(kw => stem === kw)) { return 100; }

        let hits = 0;
        for (const kw of context.keywords) {
            if (stem.includes(kw)) { hits++; }
        }

        return Math.min(100, Math.round((hits / context.keywords.length) * 100));
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        const fileName = candidate.file.fileName.toLowerCase();
        if (!context.domainAnalysis.hasSemanticMatch &&
            context.domainRules.configurationRules.entryPointFileNames.includes(fileName)) {
            return `Entry-point fallback: ${candidate.file.fileName}`;
        }
        return null;
    }
}
