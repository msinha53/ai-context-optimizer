import { ScoringResult }              from '../../models/relevance/ScoringResult';
import { FileRole, FILE_ROLE_SCORE }  from '../../models/relevance/FileRole';
import { DependencyChainResult, DependencyChainNode } from '../../models/context/DependencyChain';
import { ContextBudgetStrategyResult } from '../../models/context/ContextBudgetStrategyResult';
import { BudgetMode }                 from '../../models/context/ContextBudgetStrategyResult';
import { TargetScope }                from '../../models/context/TargetScope';
import { EntityAnalysisResult }       from '../../models/relevance/EntityMatchResult';
import { IDependencyGraphService }    from '../../interfaces/dependency/IDependencyGraphService';
import { IWorkspaceQueryService }     from '../../interfaces/query/IWorkspaceQueryService';
import { RoleClassifier }             from './RoleClassifier';
import { FILE_ROLE_PRIORITY }         from '../../models/relevance/FileRole';
import { ILogger }                    from '../../models/ILogger';

/** Maximum nodes in the dependency chain (excluding root). */
const MAX_CHAIN_NODES = 8;

/**
 * Re-ranks a list of ScoringResults using structural dependency information
 * when the pipeline is operating in SingleClass scope.
 *
 * For any other scope the input is returned unchanged — no impact on existing
 * behaviour for Workspace / MultiComponent / Module scope prompts.
 *
 * Re-ranking strategy (SingleClass):
 *  1. Identify the primary entity file (from EntityAnalysis.entities[0]).
 *  2. Classify every candidate file via RoleClassifier.
 *  3. Override finalScore using FILE_ROLE_SCORE so structural deps
 *     always outrank coincidental keyword matches.
 *  4. Within the same role, preserve the original semantic score order.
 *  5. Build a DependencyChainResult for the "## Dependency Chain" section.
 *
 * Pure function (no state stored on the instance).
 */
export class DependencyAwareRanker {

    constructor(
        private readonly _graphService:  IDependencyGraphService,
        private readonly _queryService:  IWorkspaceQueryService,
        private readonly _logger:        ILogger,
    ) {}

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Re-ranks candidates when scope == SingleClass.
     *
     * Returns the original list unchanged for any other scope, ensuring
     * backward compatibility for all non-SingleClass pipelines.
     */
    rerank(
        candidates: ScoringResult[],
        entityAnalysis: EntityAnalysisResult | null,
        strategy:       ContextBudgetStrategyResult | null,
    ): {
        rerankedCandidates: ScoringResult[];
        fileRoles:          Map<string, FileRole>;
        dependencyChain:    DependencyChainResult;
    } {
        const emptyChain: DependencyChainResult = {
            root: '', rootPath: '', nodes: [], isAvailable: false,
        };

        // Only re-rank for SingleClass scope
        if (
            !strategy ||
            strategy.mode !== BudgetMode.SingleEntity ||
            strategy.targetScope !== TargetScope.SingleClass ||
            !entityAnalysis ||
            entityAnalysis.entities.length === 0
        ) {
            return {
                rerankedCandidates: candidates,
                fileRoles:          new Map(),
                dependencyChain:    emptyChain,
            };
        }

        const primaryEntity = entityAnalysis.entities[0];
        const primaryPath   = primaryEntity.relativePath;

        if (!primaryPath) {
            return {
                rerankedCandidates: candidates,
                fileRoles:          new Map(),
                dependencyChain:    emptyChain,
            };
        }

        try {
            const graph   = this._graphService.getGraph();
            const fileRoles = this._classifyAll(candidates, graph, primaryPath);

            const rerankedCandidates = this._applyRoleScores(candidates, fileRoles);
            const dependencyChain    = this._buildChain(
                primaryPath,
                primaryEntity.entityValue,
                graph,
                fileRoles,
                candidates,
            );

            this._logger.info(
                `[DependencyAwareRanker] Re-ranked ${rerankedCandidates.length} candidates ` +
                `for "${primaryEntity.entityValue}" (SingleClass scope). ` +
                `Chain nodes: ${dependencyChain.nodes.length}.`,
            );

            return { rerankedCandidates, fileRoles, dependencyChain };

        } catch (err) {
            this._logger.error(
                `[DependencyAwareRanker] Re-ranking failed: ${String(err)}`,
                err instanceof Error ? err : undefined,
            );
            return {
                rerankedCandidates: candidates,
                fileRoles:          new Map(),
                dependencyChain:    emptyChain,
            };
        }
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    /** Classifies all candidate files and the primary entity file. */
    private _classifyAll(
        candidates:   ScoringResult[],
        graph:        ReturnType<IDependencyGraphService['getGraph']>,
        primaryPath:  string,
    ): Map<string, FileRole> {

        // Build symbol map once for all files (avoids repeated full scans)
        const symbolMap = new Map<string, any[]>();
        for (const sym of this._queryService.getAllSymbols()) {
            if (!symbolMap.has(sym.relativePath)) { symbolMap.set(sym.relativePath, []); }
            symbolMap.get(sym.relativePath)!.push(sym);
        }

        const roles = new Map<string, FileRole>();

        // Always classify the primary entity first
        roles.set(primaryPath, FileRole.Primary);

        for (const c of candidates) {
            const p = c.candidate.file.relativePath;
            if (roles.has(p)) { continue; }
            const role = RoleClassifier.classify(
                p,
                symbolMap.get(p) ?? [],
                graph ?? null,
                primaryPath,
                p === primaryPath,
            );
            roles.set(p, role);
        }

        return roles;
    }

    /**
     * Applies role-based scores to each ScoringResult.
     *
     * The override score is:
     *   roleScore + (originalScore / 1000)
     *
     * The tiny fractional part of the original score preserves the
     * semantic ordering within the same role bucket.
     */
    private _applyRoleScores(
        candidates: ScoringResult[],
        fileRoles:  Map<string, FileRole>,
    ): ScoringResult[] {
        const withScores = candidates.map(c => {
            const role      = fileRoles.get(c.candidate.file.relativePath) ?? FileRole.Dependency;
            const roleScore = FILE_ROLE_SCORE[role];
            // Tiebreaker: add a tiny fraction of the original semantic score
            const adjusted  = roleScore + (c.finalScore / 1_000);
            return {
                ...c,
                finalScore:  Math.round(adjusted * 100) / 100,
                explanation: c.explanation + `\nRole: ${role} (dependency-aware score: ${roleScore})`,
            };
        });

        // Sort descending by adjusted score (highest role priority first)
        withScores.sort((a, b) => b.finalScore - a.finalScore);

        // Restore integer finalScore for downstream consumers
        return withScores.map(c => ({
            ...c,
            finalScore: Math.round(c.finalScore),
        }));
    }

    /**
     * Builds the DependencyChainResult for the "## Dependency Chain" section.
     *
     * Includes files that are:
     *  - Already in the ranked candidates list, AND
     *  - Are direct graph dependencies of the primary entity, OR
     *  - Have a non-Dependency role (Interface, BaseClass, Storage, Model, etc.)
     *
     * Ordered by FILE_ROLE_PRIORITY, then alphabetically.
     * Capped at MAX_CHAIN_NODES entries.
     */
    private _buildChain(
        primaryPath:  string,
        entityName:   string,
        graph:        ReturnType<IDependencyGraphService['getGraph']>,
        fileRoles:    Map<string, FileRole>,
        candidates:   ScoringResult[],
    ): DependencyChainResult {

        const chainNodes: DependencyChainNode[] = [];
        const seen = new Set<string>();
        seen.add(primaryPath);

        // Collect direct graph dependencies if graph is available
        const directDepPaths = new Set<string>();
        if (graph) {
            const primaryNodes = graph.getNodes().filter(n => n.relativePath === primaryPath);
            for (const pNode of primaryNodes) {
                for (const edge of graph.getEdgesFrom(pNode.id)) {
                    const target = graph.getNode(edge.toId);
                    if (target?.relativePath && target.relativePath !== primaryPath) {
                        directDepPaths.add(target.relativePath);
                    }
                }
            }
        }

        // Collect candidate paths by role priority (exclude Primary and low-value roles)
        const eligible: { path: string; role: FileRole; name: string }[] = [];

        for (const [p, role] of fileRoles.entries()) {
            if (p === primaryPath) { continue; }
            if (role === FileRole.Generated || role === FileRole.External) { continue; }
            // Include if: has a non-Dependency structural role, OR is a direct graph dep
            if (role !== FileRole.Dependency || directDepPaths.has(p)) {
                const name = this._displayName(p);
                eligible.push({ path: p, role, name });
            }
        }

        // Sort by role priority, then name
        eligible.sort((a, b) => {
            const pa = FILE_ROLE_PRIORITY[a.role];
            const pb = FILE_ROLE_PRIORITY[b.role];
            if (pa !== pb) { return pa - pb; }
            return a.name.localeCompare(b.name);
        });

        for (const item of eligible.slice(0, MAX_CHAIN_NODES)) {
            if (seen.has(item.path)) { continue; }
            seen.add(item.path);
            chainNodes.push({
                name:         item.name,
                relativePath: item.path,
                role:         item.role,
            });
        }

        return {
            root:        entityName,
            rootPath:    primaryPath,
            nodes:       chainNodes,
            isAvailable: true,
        };
    }

    /** Returns a display-friendly name from a relative path (stem without extension). */
    private _displayName(relativePath: string): string {
        const base = relativePath.split(/[/\\]/).pop() ?? relativePath;
        const dot  = base.lastIndexOf('.');
        return dot > 0 ? base.slice(0, dot) : base;
    }
}
