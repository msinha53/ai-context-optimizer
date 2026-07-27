import { ICandidateAggregator, AggregationResult } from '../../interfaces/candidates/ICandidateAggregator';
import { ICandidateProvider }                      from '../../interfaces/candidates/ICandidateProvider';
import { ILogger }                                 from '../../models/ILogger';
import { CandidateRequest }                        from '../../models/candidates/CandidateRequest';
import { Candidate }                               from '../../models/candidates/Candidate';
import { CandidateSource }                         from '../../models/candidates/CandidateSource';
import { CandidateProviderResult }                 from '../../models/candidates/CandidateProviderResult';
import { CandidateStatistics }                     from '../../models/candidates/CandidateStatistics';
import { CandidateCache }                          from './CandidateCache';
import { isExcludedPath }                          from '../../utils/WorkspaceExclusions';

/**
 * Executes all registered ICandidateProvider instances, merges their results
 * by file path, removes duplicates, and returns a ranked candidate list with
 * pipeline statistics.
 *
 * Open/Closed Principle:
 *   New providers are added by passing them to the constructor.
 *   This class never changes for new provider types.
 *
 * Merging rule:
 *   When the same relativePath appears in multiple provider results, all
 *   CandidateSource entries are combined on a single Candidate.
 *   mergedConfidence = max(sources[*].confidence).
 */
export class CandidateAggregator implements ICandidateAggregator {

    constructor(
        private readonly _providers: ICandidateProvider[],
        private readonly _cache:     CandidateCache | null,
        private readonly _logger:    ILogger,
    ) {}

    aggregate(request: CandidateRequest): AggregationResult {
        const startTime    = Date.now();
        const providerResults: CandidateProviderResult[] = [];

        this._logger.info(`[CandidateAggregator] running ${this._providers.length} provider(s)`);

        // ── Execute every provider ────────────────────────────────────────
        for (const provider of this._providers) {
            const cacheKey = this._cache?.makeKey(provider.providerName, request);

            if (cacheKey && this._cache?.has(cacheKey)) {
                const cached = this._cache.get(cacheKey)!;
                this._logger.info(`[CandidateAggregator] ${provider.providerName} → cache hit (${cached.candidates.length})`);
                providerResults.push(cached);
                continue;
            }

            this._logger.info(`[CandidateAggregator] ${provider.providerName} → executing…`);
            const providerStart = Date.now();

            let result: CandidateProviderResult;
            try {
                result = provider.retrieve(request);
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                this._logger.error(`[CandidateAggregator] ${provider.providerName} threw: ${msg}`);
                result = {
                    providerName:    provider.providerName,
                    candidates:      [],
                    retrievalTimeMs: Date.now() - providerStart,
                    success:         false,
                    error:           msg,
                };
            }

            this._logger.info(
                `[CandidateAggregator] ${provider.providerName} → ` +
                `${result.candidates.length} candidate(s) in ${result.retrievalTimeMs}ms`
            );

            if (cacheKey && this._cache && result.success) {
                this._cache.set(cacheKey, result);
            }

            providerResults.push(result);
        }

        // ── Merge and deduplicate ─────────────────────────────────────────
        const mergeMap        = new Map<string, Candidate>();
        let   totalBeforeDedup = 0;

        for (const providerResult of providerResults) {
            for (const candidate of providerResult.candidates) {
                totalBeforeDedup++;
                const existing = mergeMap.get(candidate.relativePath);

                if (existing) {
                    // Merge: combine sources, take max confidence
                    const mergedSources: CandidateSource[] = [
                        ...existing.sources,
                        ...candidate.sources,
                    ];
                    const mergedConfidence = Math.max(...mergedSources.map(s => s.confidence));
                    mergeMap.set(candidate.relativePath, {
                        ...existing,
                        sources:          mergedSources,
                        mergedConfidence,
                    });
                } else {
                    mergeMap.set(candidate.relativePath, candidate);
                }
            }
        }

        const uniqueCount    = mergeMap.size;
        const duplicatesRemoved = totalBeforeDedup - uniqueCount;

        // ── Exclusion filter: reject candidates in excluded paths ─────────
        let excludedCount = 0;
        for (const [relPath] of mergeMap) {
            if (isExcludedPath(relPath)) {
                mergeMap.delete(relPath);
                excludedCount++;
            }
        }
        if (excludedCount > 0) {
            this._logger.info(`[CandidateAggregator] excluded ${excludedCount} candidate(s) matching exclusion rules`);
        }

        // Sort by mergedConfidence descending, then apply maxCandidates cap
        const candidates = Array.from(mergeMap.values())
            .sort((a, b) => b.mergedConfidence - a.mergedConfidence)
            .slice(0, Math.max(1, request.maxCandidates));

        const avgConfidence = candidates.length > 0
            ? Math.round(candidates.reduce((s, c) => s + c.mergedConfidence, 0) / candidates.length)
            : 0;

        const perProviderCounts: Record<string, number> = {};
        for (const r of providerResults) {
            perProviderCounts[r.providerName] = r.candidates.length;
        }

        const statistics: CandidateStatistics = {
            providersExecuted:          providerResults.length,
            candidatesRetrieved:        totalBeforeDedup,
            duplicatesRemoved,
            mergedCandidates:           candidates.length,
            averageRetrievalConfidence: avgConfidence,
            totalTimeMs:                Date.now() - startTime,
            perProviderCounts,
        };

        this._logger.info(
            `[CandidateAggregator] done — ${candidates.length} merged candidates, ` +
            `${duplicatesRemoved} duplicates removed, ${statistics.totalTimeMs}ms`
        );

        return { candidates, statistics };
    }
}
