import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';
import { IDependencyQueryService }                         from '../../../interfaces/dependency/query/IDependencyQueryService';

/**
 * Emits DependencyMatch reasons by querying the dependency graph.
 *
 * For each file in the context package, checks whether the candidate:
 *  - is directly depended on by other context files ("Used by X")
 *  - directly depends on other context files ("Depends on X")
 *
 * Never re-traverses the graph; uses the query service's cached data.
 */
export class DependencyExplanationProvider implements IExplanationProvider {

    readonly providerId = 'DependencyExplanationProvider';
    readonly category   = ExplanationCategory.Dependency;

    constructor(
        private readonly _depQueryService: IDependencyQueryService,
    ) {}

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const reasons: ExplanationReason[] = [];
        const file = candidate.candidate.file;

        // Collect all relative paths in the context package
        const contextPaths = new Set<string>();
        for (const section of context.contextPackage.sections) {
            for (const ctxFile of section.files) {
                if (ctxFile.relativePath !== file.relativePath) {
                    contextPaths.add(ctxFile.relativePath);
                }
            }
        }

        if (contextPaths.size === 0) { return []; }

        try {
            // Who depends on this file? (incoming edges)
            const dependents = this._depQueryService
                .findDirectDependencies(file.relativePath);  // actually "who uses this"

            // Cross-reference with context paths
            const usedBy = dependents
                .filter(d => contextPaths.has(d.relativePath))
                .slice(0, 3);

            for (const dep of usedBy) {
                reasons.push({
                    category:   ExplanationCategory.Dependency,
                    reasonType: ExplanationReasonType.DependencyMatch,
                    reason:     `Used by ${dep.label}`,
                    confidence: Math.min(95, 60 + dep.incomingEdges * 5),
                    evidence:   `${dep.relativePath} → ${file.relativePath}`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.Dependency] + dep.incomingEdges,
                });
            }

            // What does this file depend on? (outgoing edges)
            const dependencies = this._depQueryService
                .findIndirectDependencies(file.relativePath);

            const dependsOn = dependencies
                .filter(d => contextPaths.has(d.relativePath))
                .slice(0, 2);

            for (const dep of dependsOn) {
                reasons.push({
                    category:   ExplanationCategory.Dependency,
                    reasonType: ExplanationReasonType.DependencyMatch,
                    reason:     `Depends on ${dep.label}`,
                    confidence: 65,
                    evidence:   `${file.relativePath} → ${dep.relativePath}`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.Dependency],
                });
            }

        } catch {
            // Graph may not be available — return what we have
        }

        return reasons;
    }
}
