import { ICandidateProvider }     from '../../../interfaces/candidates/ICandidateProvider';
import { IWorkspaceQueryService } from '../../../interfaces/query/IWorkspaceQueryService';
import { ILogger }                from '../../../models/ILogger';
import { CandidateSourceType }    from '../../../models/candidates/CandidateSourceType';
import { CandidateRequest }       from '../../../models/candidates/CandidateRequest';
import { CandidateProviderResult } from '../../../models/candidates/CandidateProviderResult';
import { Candidate }              from '../../../models/candidates/Candidate';
import { fileToCandidate, passesFilter, filenameMatchConfidence } from '../CandidateProviderUtils';

/**
 * Retrieves candidates by matching keywords against file names, file
 * extensions, and folder path segments.
 *
 * Retrieval strategy:
 *   1. For each keyword, scan all indexed files for filename stem matches.
 *   2. Also run queryService.searchPath(keyword) to catch folder-name hits.
 *
 * Confidence:
 *   - Exact filename stem:       95
 *   - Filename starts with kw:   80
 *   - Filename ends with kw:     75
 *   - Partial filename match:    65
 *   - Folder segment match:      45
 *   - General path match:        35
 */
export class FileNameCandidateProvider implements ICandidateProvider {

    readonly providerName = 'FileNameCandidateProvider';
    readonly sourceType   = CandidateSourceType.FileName;

    constructor(
        private readonly queryService: IWorkspaceQueryService,
        private readonly logger:       ILogger,
    ) {}

    retrieve(request: CandidateRequest): CandidateProviderResult {
        const startTime       = Date.now();
        const maxPerProvider  = request.filters.maxResultsPerProvider ?? 50;
        const candidates      = new Map<string, Candidate>();

        this.logger.info(`[FileNameCandidateProvider] retrieving for ${request.keywords.length} keyword(s)`);

        try {
            const allFiles = this.queryService.getFiles();

            for (const keyword of request.keywords) {
                if (keyword.length < 2)               { continue; }
                if (candidates.size >= maxPerProvider) { break; }

                const kwLow = keyword.toLowerCase();

                // ── 1. Filename stem scan ─────────────────────────────────
                for (const file of allFiles) {
                    if (candidates.size >= maxPerProvider) { break; }
                    if (!passesFilter(file, request.filters)) { continue; }

                    const conf = filenameMatchConfidence(file.fileName, keyword);
                    if (conf <= 0) { continue; }

                    const existing = candidates.get(file.relativePath);
                    if (!existing || conf > existing.mergedConfidence) {
                        candidates.set(file.relativePath,
                            fileToCandidate(file, this.providerName, CandidateSourceType.FileName, conf));
                    }
                }

                // ── 2. Path / folder search ───────────────────────────────
                if (candidates.size < maxPerProvider) {
                    const pathResult = this.queryService.searchPath(keyword);
                    for (const file of pathResult.files) {
                        if (candidates.size >= maxPerProvider) { break; }
                        if (candidates.has(file.relativePath))  { continue; }
                        if (!passesFilter(file, request.filters)) { continue; }

                        const lowerPath = file.relativePath.toLowerCase().replace(/\\/g, '/');
                        const folderConf = lowerPath.includes(`/${kwLow}/`) ? 45 : 35;

                        candidates.set(file.relativePath,
                            fileToCandidate(file, this.providerName, CandidateSourceType.FileName, folderConf));
                    }
                }
            }

            const result = Array.from(candidates.values()).slice(0, maxPerProvider);
            this.logger.info(`[FileNameCandidateProvider] returned ${result.length} candidate(s)`);

            return {
                providerName:    this.providerName,
                candidates:      result,
                retrievalTimeMs: Date.now() - startTime,
                success:         true,
            };

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.error(`[FileNameCandidateProvider] error: ${msg}`);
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
