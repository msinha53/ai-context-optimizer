import { RelevanceContext }   from '../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../models/relevance/RelevanceCandidate';
import { RelevanceWeights }   from '../../models/relevance/RelevanceWeights';
import { ScoringResult }      from '../../models/relevance/ScoringResult';
import { IntentAnalysis }     from '../../models/intent/IntentAnalysis';
import { DomainAnalysis }     from '../../models/domain/DomainAnalysis';

export interface RelevanceContextBuildHints {
    readonly intentAnalysis?: IntentAnalysis | null;
    readonly domainAnalysis?: DomainAnalysis | null;
}

/**
 * Orchestrates all registered IRelevanceScorer instances to produce a
 * ranked, weighted, and normalised list of relevance results.
 *
 * Design principles:
 * - The engine never instantiates scorers; they are injected at construction.
 * - Adding a new scorer requires zero changes to this interface or its
 *   implementation (Open/Closed Principle).
 * - The engine is stateless with respect to individual queries; all
 *   per-query state lives in the RelevanceContext.
 */
export interface IRelevanceEngine {
    /**
     * Builds a reusable scoring context for a given query.
     *
     * This is a moderately expensive operation (it queries the index and
     * graph to pre-compute maps).  Callers should build the context once
     * and reuse it across multiple score() / scoreOne() calls with the
     * same query.
     */
    buildContext(query: string, hints?: RelevanceContextBuildHints): RelevanceContext;

    /**
     * Scores all candidates and returns the results sorted descending by
     * finalScore.  Results for candidates with the same final score are
     * ordered by confidence descending.
     *
     * Cached results are returned when the context versions and query match
     * a previous run.
     */
    score(context: RelevanceContext, candidates: RelevanceCandidate[]): ScoringResult[];

    /**
     * Scores a single candidate.  Useful for incremental updates or when
     * detailed per-file inspection is needed.
     *
     * Cached results are returned when applicable.
     */
    scoreOne(context: RelevanceContext, candidate: RelevanceCandidate): ScoringResult;

    /** Returns the weight configuration currently used by the engine. */
    getWeights(): RelevanceWeights;
}
