import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../../interfaces/smartcontext/ISmartContextGenerator';
import { IDependencyQueryService }   from '../../../interfaces/dependency/query/IDependencyQueryService';
import { ContextFile }               from '../../../models/context/ContextFile';
import { ScoringResult }             from '../../../models/relevance/ScoringResult';
import { SmartContextSection }       from '../../../models/smartcontext/SmartContextSection';

/**
 * Produces a Dependencies section by reusing the dependency graph.
 *
 * Never traverses the filesystem.  Queries IDependencyQueryService for:
 *  - Direct outgoing dependencies of the file (what it imports)
 *  - Which other context files import this file (incoming edges)
 *
 * Only shows files that are already present in the context package,
 * avoiding noise from out-of-scope dependencies.
 */
export class DependencyGenerator implements ISmartContextGenerator {

    readonly generatorId = 'DependencyGenerator';
    readonly priority    = 50;

    constructor(
        private readonly _depQueryService: IDependencyQueryService,
    ) {}

    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null {
        const lines: string[] = [];
        let itemCount = 0;

        // ── Outgoing: what this file imports ─────────────────────────────────
        if (contextFile.dependsOn.length > 0) {
            const shown = contextFile.dependsOn.slice(0, 6);
            const extra = contextFile.dependsOn.length - shown.length;
            lines.push(`Imports (${contextFile.dependsOn.length}):`);
            shown.forEach(dep => lines.push(`  → ${dep}`));
            if (extra > 0) { lines.push(`  ... ${extra} more`); }
            itemCount += contextFile.dependsOn.length;
        }

        // ── Incoming: which context files import this file ────────────────────
        try {
            const contextPaths = new Set<string>(
                context.contextPackage.sections.flatMap(s => s.files.map(f => f.relativePath))
            );
            contextPaths.delete(contextFile.relativePath);

            const incomingDeps = this._depQueryService
                .findDirectDependencies(contextFile.relativePath)
                .filter(d => contextPaths.has(d.relativePath))
                .slice(0, 4);

            if (incomingDeps.length > 0) {
                lines.push(`Used by (${incomingDeps.length}):`);
                incomingDeps.forEach(d => lines.push(`  ← ${d.label} (${d.relativePath})`));
                itemCount += incomingDeps.length;
            }
        } catch {
            // Dependency graph may be absent — skip incoming edges silently
        }

        if (lines.length === 0) { return null; }

        const content = lines.join('\n');
        return {
            generatorId: this.generatorId,
            title:       'Dependencies',
            content,
            tokens:      Math.ceil(content.length / 4),
            priority:    this.priority,
            itemCount,
        };
    }
}
