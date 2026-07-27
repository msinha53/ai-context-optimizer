import { DependencyNodeSummary }   from '../dependency/query/DependencyNodeSummary';
import { WorkspaceSymbolSummary }  from '../query/WorkspaceSymbolSummary';
import { IntentType }              from '../intent/IntentType';
import { DomainAnalysis }          from '../domain/DomainAnalysis';
import { DomainRuleConfiguration } from '../domain/DomainRule';

/**
 * Immutable context object passed to every scorer for a single scoring run.
 *
 * Built once by RelevanceEngine.buildContext() and reused across all
 * candidates in the same run.  Pre-computed maps eliminate redundant traversals
 * inside individual scorers.
 */
export interface RelevanceContext {
    /** The raw query string entered by the user. */
    readonly query:              string;
    /** Stop-word-filtered, camelCase-expanded tokens extracted from the query. */
    readonly keywords:           string[];
    /** ISO 8601 timestamp when the current semantic index was built, or null. */
    readonly indexVersion:       string | null;
    /** ISO 8601 timestamp when the current dependency graph was built, or null. */
    readonly graphVersion:       string | null;
    /** ISO 8601 creation timestamp for this context (used in recency calculations). */
    readonly contextCreatedAt:   string;
    /**
     * Maps relativePath → all dependency nodes that originate from that file.
     * Populated from the in-memory dependency graph; empty map when no graph exists.
     */
    readonly fileNodeMap:        ReadonlyMap<string, DependencyNodeSummary[]>;
    /**
     * Maps relativePath → all symbols extracted during workspace indexing.
     * Populated from WorkspaceQueryService.getAllSymbols(); empty when not indexed.
     */
    readonly fileSymbolMap:      ReadonlyMap<string, WorkspaceSymbolSummary[]>;
    /**
     * Pre-computed maximum aggregate edge count across all files.
     * Used by DependencyScorer to normalise connectivity to 0–100.
     * Guaranteed to be at least 1.
     */
    readonly maxFileNodeEdges:   number;
    /** Total number of indexed files (for relative comparisons). */
    readonly totalIndexedFiles:  number;
    /** Intent detected upstream (when available), else Unknown. */
    readonly intent:             IntentType;
    /** Intent confidence (0-100) detected upstream. */
    readonly intentConfidence:   number;
    /** Technologies detected by the intent analysis layer. */
    readonly detectedTechnologies: string[];
    /** Domain analysis computed for the current prompt. */
    readonly domainAnalysis:     DomainAnalysis;
    /** Loaded domain/configuration/technology boost rules. */
    readonly domainRules:        DomainRuleConfiguration;
    /** True when prompt explicitly targets configuration changes. */
    readonly isConfigurationRequest: boolean;
    /**
     * Direct file-to-file outgoing dependencies: from relativePath -> set of dependent relativePaths.
     * Built from the existing dependency graph and reused by dependency-aware scorers.
     */
    readonly fileDependencyMap:  ReadonlyMap<string, ReadonlySet<string>>;
    /** Reverse dependency map: to relativePath -> set of dependent callers. */
    readonly reverseFileDependencyMap: ReadonlyMap<string, ReadonlySet<string>>;
}
