import { IRelevanceScorer }  from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory }   from '../../../models/relevance/ScoringCategory';
import { RelevanceContext }  from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

/**
 * Scores a candidate based on its connectivity in the dependency graph.
 *
 * A highly connected file (many other files depend on it or it depends on many
 * others) is structurally important and more likely to be relevant to any
 * non-trivial prompt.
 *
 * Score rationale:
 *   - Aggregate all dependency-graph edges for every node that originates from
 *     this file (File node + all class/method/interface nodes).
 *   - Normalise against the maximum aggregate edge count across all files in
 *     the context (pre-computed as context.maxFileNodeEdges).
 *   - Returns 0 when no dependency graph has been built yet.
 */
export class DependencyScorer implements IRelevanceScorer {

    getName(): string { return 'DependencyScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Dependency; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        const nodes = context.fileNodeMap.get(candidate.file.relativePath);
        if (!nodes || nodes.length === 0) { return 0; }

        const totalEdges = nodes.reduce((sum, n) => sum + n.totalEdges, 0);
        return Math.min(100, Math.round((totalEdges / context.maxFileNodeEdges) * 100));
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        const nodes = context.fileNodeMap.get(candidate.file.relativePath);
        if (!nodes || nodes.length === 0) { return null; }
        const totalEdges = nodes.reduce((sum, n) => sum + n.totalEdges, 0);
        if (totalEdges === 0) { return null; }
        return `Dependency graph: ${totalEdges} connected edge(s)`;
    }
}
