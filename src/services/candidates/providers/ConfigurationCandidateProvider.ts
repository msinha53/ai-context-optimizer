import { ICandidateProvider }      from '../../../interfaces/candidates/ICandidateProvider';
import { IDependencyQueryService } from '../../../interfaces/dependency/query/IDependencyQueryService';
import { IWorkspaceQueryService }  from '../../../interfaces/query/IWorkspaceQueryService';
import { ILogger }                 from '../../../models/ILogger';
import { CandidateSourceType }     from '../../../models/candidates/CandidateSourceType';
import { CandidateRequest }        from '../../../models/candidates/CandidateRequest';
import { CandidateProviderResult } from '../../../models/candidates/CandidateProviderResult';
import { Candidate }               from '../../../models/candidates/Candidate';
import { WorkspaceFileSummary }    from '../../../models/query/WorkspaceFileSummary';
import { fileToCandidate, passesFilter } from '../CandidateProviderUtils';

/** File extensions that are always treated as configuration. */
const CONFIG_EXTENSIONS = ['.json', '.yaml', '.yml', '.env', '.toml', '.ini', '.config', '.xml'];

/**
 * Retrieves configuration candidates from two sources:
 *   1. 'Configuration' nodes in the dependency graph.
 *   2. Files with well-known configuration extensions from the semantic index.
 *
 * Confidence:
 *   - Config node with keyword in filename: 85
 *   - Config node without keyword:          55
 *   - Config-extension file with keyword:   80
 *   - Config-extension file without keyword: 45
 */
export class ConfigurationCandidateProvider implements ICandidateProvider {

    readonly providerName = 'ConfigurationCandidateProvider';
    readonly sourceType   = CandidateSourceType.Configuration;

    constructor(
        private readonly depQueryService: IDependencyQueryService,
        private readonly queryService:    IWorkspaceQueryService,
        private readonly logger:          ILogger,
    ) {}

    retrieve(request: CandidateRequest): CandidateProviderResult {
        const startTime       = Date.now();
        const maxPerProvider  = request.filters.maxResultsPerProvider ?? 50;
        const candidates      = new Map<string, Candidate>();

        this.logger.info('[ConfigurationCandidateProvider] retrieving');

        try {
            const allFiles = this.queryService.getFiles();
            const fileMap  = new Map<string, WorkspaceFileSummary>(
                allFiles.map(f => [f.relativePath, f])
            );

            // ── 1. Configuration nodes from the dependency graph ──────────
            for (const node of this.depQueryService.findNodesByType('Configuration')) {
                if (candidates.size >= maxPerProvider) { break; }
                if (!node.relativePath)               { continue; }

                const file = fileMap.get(node.relativePath);
                if (!file || !passesFilter(file, request.filters)) { continue; }

                const hasKeyword = this._hasKeyword(file.fileName, request.keywords);
                const conf       = hasKeyword ? 85 : 55;

                candidates.set(file.relativePath,
                    fileToCandidate(file, this.providerName, CandidateSourceType.Configuration, conf));
            }

            // ── 2. Config-extension files from the semantic index ─────────
            for (const ext of CONFIG_EXTENSIONS) {
                if (candidates.size >= maxPerProvider) { break; }
                for (const file of this.queryService.getFilesByExtension(ext)) {
                    if (candidates.size >= maxPerProvider)   { break; }
                    if (candidates.has(file.relativePath))   { continue; }
                    if (!passesFilter(file, request.filters)) { continue; }

                    const hasKeyword = this._hasKeyword(file.fileName, request.keywords);
                    const conf       = hasKeyword ? 80 : 45;

                    candidates.set(file.relativePath,
                        fileToCandidate(file, this.providerName, CandidateSourceType.Configuration, conf));
                }
            }

            const result = Array.from(candidates.values()).slice(0, maxPerProvider);
            this.logger.info(`[ConfigurationCandidateProvider] returned ${result.length} candidate(s)`);

            return {
                providerName:    this.providerName,
                candidates:      result,
                retrievalTimeMs: Date.now() - startTime,
                success:         true,
            };

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.error(`[ConfigurationCandidateProvider] error: ${msg}`);
            return {
                providerName:    this.providerName,
                candidates:      [],
                retrievalTimeMs: Date.now() - startTime,
                success:         false,
                error:           msg,
            };
        }
    }

    private _hasKeyword(fileName: string, keywords: string[]): boolean {
        const lower = fileName.toLowerCase();
        return keywords.some(kw => kw.length >= 2 && lower.includes(kw.toLowerCase()));
    }
}
