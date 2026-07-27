import { ICandidateProvider }       from '../../../interfaces/candidates/ICandidateProvider';
import { IDependencyQueryService }  from '../../../interfaces/dependency/query/IDependencyQueryService';
import { IWorkspaceQueryService }   from '../../../interfaces/query/IWorkspaceQueryService';
import { ILogger }                  from '../../../models/ILogger';
import { CandidateSourceType }      from '../../../models/candidates/CandidateSourceType';
import { CandidateRequest }         from '../../../models/candidates/CandidateRequest';
import { CandidateProviderResult }  from '../../../models/candidates/CandidateProviderResult';
import { Candidate }                from '../../../models/candidates/Candidate';
import { WorkspaceFileSummary }     from '../../../models/query/WorkspaceFileSummary';
import { fileToCandidate, passesFilter } from '../CandidateProviderUtils';

/**
 * Retrieves candidates using the dependency graph.
 *
 * Retrieval strategy:
 *   1. findNodesByName(kw) — graph nodes whose label contains the keyword.
 *      Files that host matched nodes are primary candidates.
 *   2. findDirectDependencies(nodeId) — files directly imported by primary
 *      candidates.
 *   3. findNodesByType('File') — file nodes whose label matches a keyword.
 *
 * Confidence:
 *   - Node label matches keyword exactly:  85
 *   - Node label contains keyword:         75
 *   - Direct dependency of a matched file: 50
 */
export class DependencyCandidateProvider implements ICandidateProvider {

    readonly providerName = 'DependencyCandidateProvider';
    readonly sourceType   = CandidateSourceType.Dependency;

    constructor(
        private readonly depQueryService: IDependencyQueryService,
        private readonly queryService:    IWorkspaceQueryService,
        private readonly logger:          ILogger,
    ) {}

    retrieve(request: CandidateRequest): CandidateProviderResult {
        const startTime       = Date.now();
        const maxPerProvider  = request.filters.maxResultsPerProvider ?? 50;
        const candidates      = new Map<string, Candidate>();

        this.logger.info(`[DependencyCandidateProvider] retrieving for ${request.keywords.length} keyword(s)`);

        try {
            const allFiles = this.queryService.getFiles();
            const fileMap  = new Map<string, WorkspaceFileSummary>(
                allFiles.map(f => [f.relativePath, f])
            );

            for (const keyword of request.keywords) {
                if (keyword.length < 2)               { continue; }
                if (candidates.size >= maxPerProvider) { break; }

                // ── 1. Find graph nodes matching keyword ─────────────────
                const matchedNodes = this.depQueryService.findNodesByName(keyword);

                for (const node of matchedNodes) {
                    if (candidates.size >= maxPerProvider) { break; }
                    if (!node.relativePath)               { continue; }

                    const file = fileMap.get(node.relativePath);
                    if (!file || !passesFilter(file, request.filters)) { continue; }

                    const kwLow  = keyword.toLowerCase();
                    const lbl    = node.label.toLowerCase();
                    const conf   = lbl === kwLow ? 85 : 75;

                    if (!candidates.has(node.relativePath)) {
                        candidates.set(node.relativePath,
                            fileToCandidate(file, this.providerName, CandidateSourceType.Dependency, conf));
                    }

                    // ── 2. Direct dependencies of matched nodes ──────────
                    for (const dep of this.depQueryService.findDirectDependencies(node.id)) {
                        if (candidates.size >= maxPerProvider)   { break; }
                        if (!dep.relativePath)                   { continue; }
                        if (dep.type !== 'File' && dep.type !== 'Configuration') { continue; }
                        if (candidates.has(dep.relativePath))    { continue; }

                        const depFile = fileMap.get(dep.relativePath);
                        if (!depFile || !passesFilter(depFile, request.filters)) { continue; }

                        candidates.set(dep.relativePath,
                            fileToCandidate(depFile, this.providerName, CandidateSourceType.Dependency, 50));
                    }
                }
            }

            // ── 3. File nodes whose label matches a keyword ──────────────
            if (candidates.size < maxPerProvider) {
                const fileNodes = this.depQueryService.findNodesByType('File');
                for (const node of fileNodes) {
                    if (candidates.size >= maxPerProvider)   { break; }
                    if (!node.relativePath)                  { continue; }
                    if (candidates.has(node.relativePath))   { continue; }

                    const lbl = node.label.toLowerCase();
                    if (!request.keywords.some(kw => kw.length >= 2 && lbl.includes(kw.toLowerCase()))) {
                        continue;
                    }

                    const file = fileMap.get(node.relativePath);
                    if (!file || !passesFilter(file, request.filters)) { continue; }

                    candidates.set(node.relativePath,
                        fileToCandidate(file, this.providerName, CandidateSourceType.Dependency, 65));
                }
            }

            const result = Array.from(candidates.values()).slice(0, maxPerProvider);
            this.logger.info(`[DependencyCandidateProvider] returned ${result.length} candidate(s)`);

            return {
                providerName:    this.providerName,
                candidates:      result,
                retrievalTimeMs: Date.now() - startTime,
                success:         true,
            };

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.error(`[DependencyCandidateProvider] error: ${msg}`);
            return {
                providerName:    this.providerName,
                candidates:      [],
                retrievalTimeMs: Date.now() - startTime,
                success:         false,
                error:           msg,
            };
        }
    }
}
