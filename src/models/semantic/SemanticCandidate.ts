export interface SemanticCandidateSignalScores {
    readonly keywordSimilarity: number;
    readonly businessVocabularySimilarity: number;
    readonly filenameSimilarity: number;
    readonly folderSimilarity: number;
    readonly namespaceSimilarity: number;
    readonly classNameSimilarity: number;
    readonly methodSimilarity: number;
    readonly symbolSimilarity: number;
    readonly configurationSimilarity: number;
    readonly dependencyGraphSimilarity: number;
    readonly crossLayerSimilarity: number;
    readonly technologySimilarity: number;
    readonly domainSimilarity: number;
}

/**
 * Candidate discovered by the semantic discovery stage.
 *
 * This model is intentionally richer than Candidate because discovery needs
 * transparent per-signal evidence for diagnostics and dashboard reporting.
 */
export interface SemanticCandidate {
    readonly relativePath: string;
    readonly fileName: string;
    readonly language: string;
    readonly estimatedTokenCount: number;
    readonly symbolCount: number;
    readonly lineCount: number;
    /** Weighted semantic confidence 0-100 (retrieval confidence, not final rank). */
    readonly confidence: number;
    /** Normalized per-signal scores 0-1. */
    readonly signals: SemanticCandidateSignalScores;
    /** Human-readable list of signals that contributed to this candidate. */
    readonly matchedSignals: string[];
    /** Expanded terms that contributed to this candidate. */
    readonly matchedTerms: string[];
    /** Canonical business terms (e.g. UNT) that matched through expansion. */
    readonly matchedBusinessTerms: string[];
    /** Human-readable reasons used by diagnostics. */
    readonly reasons: string[];
}
