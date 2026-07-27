import { IExplainabilityService }   from '../../interfaces/explainability/IExplainabilityService';
import { IExplanationProvider, ExplanationProviderContext } from '../../interfaces/explainability/IExplanationProvider';
import { ILogger }                   from '../../models/ILogger';
import { ExplanationRequest }        from '../../models/explainability/ExplanationRequest';
import { ExplanationResult }         from '../../models/explainability/ExplanationResult';
import { ExplanationItem }           from '../../models/explainability/ExplanationItem';
import { ExplanationReason }         from '../../models/explainability/ExplanationReason';
import { ExplanationSummary }        from '../../models/explainability/ExplanationSummary';
import { ExplanationStatistics }     from '../../models/explainability/ExplanationStatistics';
import { ExplanationCategory }       from '../../models/explainability/ExplanationCategory';
import { ExplanationReasonType }     from '../../models/explainability/ExplanationReasonType';
import { IntentType }                from '../../models/intent/IntentType';
import { ScoringResult }             from '../../models/relevance/ScoringResult';
import { ExplanationCache }          from './ExplanationCache';

/**
 * Coordinates all registered IExplanationProvider implementations to
 * produce per-file explanations and an aggregate summary.
 *
 * Open/Closed Principle
 * ──────────────────────
 * Adding a new explanation provider requires injecting it into the
 * constructor array in extension.ts — ZERO changes inside this class.
 *
 * Performance
 * ───────────
 * - All upstream pipeline data (intent analysis, scores, context) is
 *   consumed directly — nothing is recomputed.
 * - Explanation items are individually cached by (prompt, path, score, intent).
 */
export class ExplainabilityService implements IExplainabilityService {

    constructor(
        private readonly _providers: IExplanationProvider[],
        private readonly _cache:     ExplanationCache,
        private readonly _logger:    ILogger,
    ) {}

    // ── IExplainabilityService ────────────────────────────────────────────────

    explain(request: ExplanationRequest): ExplanationResult {
        const startMs = Date.now();
        this._logger.info(
            `[ExplainabilityService] Starting — ${request.rankedCandidates.length} candidates, ` +
            `${this._providers.length} provider(s)`
        );

        // Determine how many files to explain
        const includedPaths = new Set<string>(
            request.contextPackage.sections.flatMap(s => s.files.map(f => f.relativePath))
        );
        const topN        = request.topN ?? includedPaths.size;
        const toExplain   = request.rankedCandidates
            .filter(r => includedPaths.has(r.candidate.file.relativePath))
            .slice(0, Math.max(topN, includedPaths.size));

        const context: ExplanationProviderContext = {
            prompt:          request.prompt,
            intentAnalysis:  request.intentAnalysis,
            allRankedFiles:  request.rankedCandidates,
            contextPackage:  request.contextPackage,
            entityAnalysis:  request.entityAnalysis ?? null,
        };

        const intentVersion = request.intentAnalysis?.analysedAt ?? null;
        let cacheHits = 0;
        const items: ExplanationItem[] = [];

        for (const scored of toExplain) {
            const key    = this._cache.buildKey(
                request.prompt,
                scored.candidate.file.relativePath,
                scored.finalScore,
                intentVersion,
            );
            const cached = this._cache.get(key);
            if (cached) {
                cacheHits++;
                items.push(cached);
                continue;
            }

            const item = this.explainSingle(scored, context);
            this._cache.set(key, item);
            items.push(item);
        }

        const summary    = this.buildSummary(items, request.intentAnalysis?.primaryIntent ?? null);
        const totalMs    = Date.now() - startMs;
        const totalReasons  = items.reduce((n, it) => n + it.reasons.length, 0);
        const byCategory: Record<string, number> = {};
        for (const item of items) {
            for (const r of item.reasons) {
                byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
            }
        }

        this._logger.info(
            `[ExplainabilityService] Done — ${items.length} files, ` +
            `${totalReasons} reason(s), ${cacheHits} cache hit(s), ${totalMs}ms`
        );

        const statistics: ExplanationStatistics = {
            generationMs:      totalMs,
            providersExecuted: this._providers.length,
            totalReasons,
            reasonsByCategory: Object.freeze(byCategory),
            filesExplained:    items.length,
            cacheHit:          cacheHits > 0,
        };

        return {
            request,
            items,
            summary,
            statistics,
            generatedAt: new Date().toISOString(),
        };
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private explainSingle(
        scored:  ScoringResult,
        context: ExplanationProviderContext,
    ): ExplanationItem {
        const allReasons: ExplanationReason[] = [];

        for (const provider of this._providers) {
            try {
                const reasons = provider.explain(scored, context);
                allReasons.push(...reasons);
            } catch (err) {
                this._logger.warn(
                    `[ExplainabilityService] Provider ${provider.providerId} failed: ` +
                    `${err instanceof Error ? err.message : String(err)}`
                );
            }
        }

        const deduped = this.deduplicate(allReasons);
        const sorted  = deduped.sort((a, b) => b.weight - a.weight);

        return {
            relativePath:       scored.candidate.file.relativePath,
            confidence:         scored.confidence,
            overallExplanation: this.buildFileExplanation(
                scored.candidate.file.fileName,
                context.intentAnalysis?.primaryIntent ?? null,
                sorted,
            ),
            reasons:  sorted,
            topReason: sorted[0] ?? null,
        };
    }

    private deduplicate(reasons: ExplanationReason[]): ExplanationReason[] {
        const seen = new Set<string>();
        return reasons.filter(r => {
            const key = `${r.reasonType}|${r.evidence}`;
            if (seen.has(key)) { return false; }
            seen.add(key);
            return true;
        });
    }

    private buildFileExplanation(
        fileName:      string,
        primaryIntent: IntentType | null,
        reasons:       ExplanationReason[],
    ): string {
        if (reasons.length === 0) {
            return `${fileName} is relevant to the prompt.`;
        }
        const top = reasons[0];
        switch (top.category) {
            case ExplanationCategory.EntityMatch:
                // top.reason contains the human-readable entity match description
                // generated by EntityMatchExplanationProvider (e.g. "Exact entity
                // match for 'AuthService'").  Surface it directly so the user sees
                // the actual entity name rather than a generic sentence.
                return top.reason
                    ? `${fileName} — ${top.reason}`
                    : `${fileName} directly matches a named type or symbol in the prompt.`;
            case ExplanationCategory.Intent:
                return `${fileName} is selected for the ${primaryIntent ?? top.reason ?? top.evidence} request.`;
            case ExplanationCategory.Technology:
                return `${fileName} matches the ${top.evidence} technology context.`;
            case ExplanationCategory.Dependency:
                return `${fileName} is included because of dependency relationships${top.reason ? ` — ${top.reason}` : ' in the codebase'}.`;
            case ExplanationCategory.Symbol:
                return top.reason
                    ? `${fileName} — ${top.reason}`
                    : `${fileName} contains symbols relevant to the prompt.`;
            case ExplanationCategory.FileName:
                return `${fileName} — the file name directly matches a prompt keyword.`;
            default:
                return `${fileName} is relevant based on ${top.category.toLowerCase()} signals.`;
        }
    }

    private buildSummary(
        items:         ExplanationItem[],
        primaryIntent: IntentType | string | null,
    ): ExplanationSummary {
        // Aggregate dominant reason type
        const typeCounts = new Map<ExplanationReasonType, number>();
        const seenTypes  = new Set<ExplanationReasonType>();
        const topReasons: ExplanationReason[] = [];

        for (const item of items) {
            for (const r of item.reasons) {
                typeCounts.set(r.reasonType, (typeCounts.get(r.reasonType) ?? 0) + 1);
            }
            if (item.topReason && !seenTypes.has(item.topReason.reasonType)) {
                seenTypes.add(item.topReason.reasonType);
                topReasons.push(item.topReason);
            }
        }

        let dominantType = ExplanationReasonType.KeywordMatch;
        let maxCount     = 0;
        for (const [type, count] of typeCounts) {
            if (count > maxCount) { maxCount = count; dominantType = type; }
        }

        // Top technology from intent analysis
        const topTechReason = items
            .flatMap(i => i.reasons)
            .find(r => r.category === ExplanationCategory.Technology);
        const topTechnology = topTechReason?.evidence.split('"')[1] ?? null;

        const intentLabel = primaryIntent ? String(primaryIntent) : 'Unknown';

        let shortSummary = items.length === 1
            ? `1 file selected`
            : `${items.length} files selected`;
        if (intentLabel !== 'Unknown') {
            shortSummary += ` for the ${intentLabel} request`;
        }
        if (topTechnology) {
            shortSummary += ` involving ${topTechnology}`;
        }
        shortSummary += '.';

        return {
            totalFilesExplained: items.length,
            topIntent:           intentLabel,
            topTechnology,
            dominantReasonType:  dominantType,
            shortSummary,
            topReasons:          topReasons.sort((a, b) => b.weight - a.weight).slice(0, 5),
        };
    }
}
