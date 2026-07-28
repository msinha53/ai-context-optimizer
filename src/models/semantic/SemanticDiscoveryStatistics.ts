/**
 * Aggregate telemetry for one semantic discovery run.
 */
export interface SemanticDiscoveryStatistics {
    readonly durationMs: number;
    readonly featureAnalysisMs: number;
    readonly baseKeywordCount: number;
    readonly expandedKeywordCount: number;
    readonly candidatesDiscovered: number;
    readonly vocabularyMatches: number;
    readonly businessEntityMatches: number;
    readonly folderMatches: number;
    readonly dependencyMatches: number;
    readonly crossLayerMatches: number;
    readonly namespaceMatches: number;
    readonly technologyMatches: number;
    readonly domainMatches: number;
    readonly crossLayerRelationships: string[];
    /** Number of candidates where each signal contributed (>0). */
    readonly signalHits: Readonly<Record<string, number>>;
}
