import { ICandidateProvider }     from '../../../interfaces/candidates/ICandidateProvider';
import { CandidateSourceType }    from '../../../models/candidates/CandidateSourceType';
import { CandidateRequest }       from '../../../models/candidates/CandidateRequest';
import { CandidateProviderResult } from '../../../models/candidates/CandidateProviderResult';
import { Candidate }              from '../../../models/candidates/Candidate';
import { IWorkspaceQueryService } from '../../../interfaces/query/IWorkspaceQueryService';
import { ILogger }                from '../../../models/ILogger';
import { fileToCandidate, passesFilter } from '../CandidateProviderUtils';

/**
 * Retrieves candidates by searching indexed symbols, classes, interfaces,
 * methods, and file names for each extracted keyword.
 *
 * Retrieval strategy:
 *   1. searchKeyword(kw) — matches file names and all symbol names.
 *   2. findClasses(kw)   — class definitions containing the keyword.
 *   3. findInterfaces(kw) — interface definitions containing the keyword.
 *   4. findMethods(kw)   — method/function definitions containing the keyword.
 *
 * Confidence:
 *   - Exact filename-stem match:  90
 *   - Partial filename match:     70
 *   - Class/interface symbol hit: 70
 *   - Method symbol hit:          60
 *   - General keyword search hit: 50
 */
export class KeywordCandidateProvider implements ICandidateProvider {

    readonly providerName = 'KeywordCandidateProvider';
    readonly sourceType   = CandidateSourceType.Keyword;

    constructor(
        private readonly queryService: IWorkspaceQueryService,
        private readonly logger:       ILogger,
    ) {}

    retrieve(request: CandidateRequest): CandidateProviderResult {
        const startTime       = Date.now();
        const maxPerProvider  = request.filters.maxResultsPerProvider ?? 50;
        const candidates      = new Map<string, Candidate>();

        this.logger.info(`[KeywordCandidateProvider] retrieving for ${request.keywords.length} keyword(s)`);

        try {
            for (const keyword of request.keywords) {
                if (keyword.length < 2)           { continue; }
                if (candidates.size >= maxPerProvider) { break; }

                // ── 1. General keyword search ────────────────────────────
                const searchResult = this.queryService.searchKeyword(keyword);

                for (const file of searchResult.files) {
                    if (candidates.size >= maxPerProvider) { break; }
                    if (!passesFilter(file, request.filters)) { continue; }

                    const confidence = this._pathConfidence(file.fileName, keyword);
                    const existing   = candidates.get(file.relativePath);
                    if (!existing || confidence > existing.mergedConfidence) {
                        candidates.set(file.relativePath,
                            fileToCandidate(file, this.providerName, CandidateSourceType.Keyword, confidence));
                    }
                }

                // ── 2. Class symbols ─────────────────────────────────────
                for (const sym of this.queryService.findClasses(keyword)) {
                    if (candidates.size >= maxPerProvider) { break; }
                    if (candidates.has(sym.relativePath))  { continue; }
                    const file = this.queryService.getFile(sym.relativePath);
                    if (!file || !passesFilter(file, request.filters)) { continue; }
                    candidates.set(sym.relativePath,
                        fileToCandidate(file, this.providerName, CandidateSourceType.Class, 70));
                }

                // ── 3. Interface symbols ─────────────────────────────────
                for (const sym of this.queryService.findInterfaces(keyword)) {
                    if (candidates.size >= maxPerProvider) { break; }
                    if (candidates.has(sym.relativePath))  { continue; }
                    const file = this.queryService.getFile(sym.relativePath);
                    if (!file || !passesFilter(file, request.filters)) { continue; }
                    candidates.set(sym.relativePath,
                        fileToCandidate(file, this.providerName, CandidateSourceType.Interface, 70));
                }

                // ── 4. Method symbols ────────────────────────────────────
                for (const sym of this.queryService.findMethods(keyword)) {
                    if (candidates.size >= maxPerProvider) { break; }
                    if (candidates.has(sym.relativePath))  { continue; }
                    const file = this.queryService.getFile(sym.relativePath);
                    if (!file || !passesFilter(file, request.filters)) { continue; }
                    candidates.set(sym.relativePath,
                        fileToCandidate(file, this.providerName, CandidateSourceType.Method, 60));
                }
            }

            const result = Array.from(candidates.values()).slice(0, maxPerProvider);
            this.logger.info(`[KeywordCandidateProvider] returned ${result.length} candidate(s)`);

            return {
                providerName:    this.providerName,
                candidates:      result,
                retrievalTimeMs: Date.now() - startTime,
                success:         true,
            };

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.error(`[KeywordCandidateProvider] error: ${msg}`);
            return {
                providerName:    this.providerName,
                candidates:      [],
                retrievalTimeMs: Date.now() - startTime,
                success:         false,
                error:           msg,
            };
        }
    }

    private _pathConfidence(fileName: string, keyword: string): number {
        const stem  = fileName.toLowerCase().replace(/\.[^.]+$/, '');
        const kwLow = keyword.toLowerCase();
        if (stem === kwLow)       { return 90; }
        if (stem.includes(kwLow)) { return 70; }
        return 50;
    }
}
