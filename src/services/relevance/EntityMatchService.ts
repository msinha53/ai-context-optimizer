import * as path from 'path';

import { IWorkspaceQueryService }  from '../../interfaces/query/IWorkspaceQueryService';
import { IntentEntity, EntityType } from '../../models/intent/IntentEntity';
import { ScoringResult }            from '../../models/relevance/ScoringResult';
import {
    EntityMatch,
    EntityAnalysisResult,
    EntityMatchStatus,
} from '../../models/relevance/EntityMatchResult';

import {
    FUZZY_MATCH_THRESHOLD  as FUZZY_THRESHOLD,
    BOOST_EXACT_FILE,
    BOOST_EXACT_CLASS,
    BOOST_EXACT_INTERFACE,
    BOOST_EXACT_NAMESPACE,
    BOOST_EXACT_METHOD,
    GENERIC_FILE_STEMS,
    GENERIC_PENALTY_FACTOR,
} from '../../utils/RankingConstants';

// ── Levenshtein utilities (module-level, no allocations beyond the DP row) ───

/**
 * Standard Levenshtein distance using a single-row DP.
 * O(min(a,b)) space, O(a×b) time.
 */
function levenshtein(a: string, b: string): number {
    const s = a.length <= b.length ? a : b;
    const t = a.length <= b.length ? b : a;
    const m = s.length, n = t.length;
    const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
        let prev = dp[0];
        dp[0] = i;
        for (let j = 1; j <= n; j++) {
            const tmp = dp[j];
            dp[j] = s[i - 1] === t[j - 1]
                ? prev
                : Math.min(prev, dp[j - 1], dp[j]) + 1;
            prev = tmp;
        }
    }
    return dp[n];
}

/** Returns similarity percentage 0–100 based on Levenshtein distance. */
function strSimilarity(a: string, b: string): number {
    const maxLen = Math.max(a.length, b.length);
    if (maxLen === 0) { return 100; }
    return Math.round((1 - levenshtein(a.toLowerCase(), b.toLowerCase()) / maxLen) * 100);
}

// ── EntityMatchService ─────────────────────────────────────────────────────

/**
 * Performs entity-aware file matching against the workspace semantic index.
 *
 * Responsibilities
 * ─────────────────
 * 1. Exact file-name matching   → boost to 100.
 * 2. Exact symbol matching      → boost to 90–95 depending on symbol kind.
 * 3. Fuzzy similarity matching  → proportional boost for similarity ≥ threshold.
 * 4. Static helper to apply entity boosts after normal relevance scoring.
 * 5. Static helper to apply a generic-file penalty.
 *
 * Design principles
 * ──────────────────
 * - Stateless: every public method derives its result from its arguments only.
 * - Never throws: errors are caught and yield a NotFound result for that entity.
 * - Injected IWorkspaceQueryService keeps it decoupled from the index implementation.
 */
export class EntityMatchService {

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Analyses every extracted entity against the workspace index.
     *
     * @param entities     Named entities from IntentAnalysis.entities.
     * @param queryService Read-only gateway to the semantic index.
     */
    analyzeEntities(
        entities:     IntentEntity[],
        queryService: IWorkspaceQueryService,
    ): EntityAnalysisResult {
        const t0 = Date.now();

        const matches: EntityMatch[] = entities.map(e => {
            try {
                return this.matchEntity(e, queryService);
            } catch {
                return this.notFoundMatch(e);
            }
        });

        const exactMatchCount = matches.filter(m => m.matchStatus === 'Exact').length;
        const fuzzyMatchCount = matches.filter(m => m.matchStatus === 'Fuzzy').length;
        const notFoundCount   = matches.filter(m => m.matchStatus === 'NotFound').length;

        const fallbackMessage = this.buildFallbackMessage(matches);

        return {
            entities:        matches,
            exactMatchCount,
            fuzzyMatchCount,
            notFoundCount,
            fallbackMessage,
            analysisMs:  Date.now() - t0,
            analysedAt:  new Date().toISOString(),
        };
    }

    // ── Static post-processing helpers ────────────────────────────────────────

    /**
     * Boosts the finalScore of entity-matched files so they rank above generic
     * keyword matches.  Files not in the entity match set are untouched.
     *
     * @returns A new sorted ScoringResult[] — the input is never mutated.
     */
    static applyEntityBoosts(
        results:       ScoringResult[],
        entityAnalysis: EntityAnalysisResult,
    ): ScoringResult[] {
        // Build boost map: relativePath → desired minimum finalScore
        const boostMap = new Map<string, number>();
        for (const m of entityAnalysis.entities) {
            if (m.relativePath && m.boostScore > 0) {
                const existing = boostMap.get(m.relativePath) ?? 0;
                if (m.boostScore > existing) {
                    boostMap.set(m.relativePath, m.boostScore);
                }
            }
        }

        if (boostMap.size === 0) { return results; }

        const boosted = results.map(r => {
            const desiredMin = boostMap.get(r.candidate.file.relativePath);
            if (desiredMin === undefined || r.finalScore >= desiredMin) { return r; }
            return { ...r, finalScore: desiredMin };
        });

        return boosted.sort((a, b) =>
            b.finalScore !== a.finalScore
                ? b.finalScore - a.finalScore
                : b.confidence - a.confidence,
        );
    }

    /**
     * Reduces the finalScore of generic infrastructure files unless:
     *   - the file is an entity match, OR
     *   - the file's name stem appears explicitly in the query keywords.
     *
     * @returns A new sorted ScoringResult[] — the input is never mutated.
     */
    static applyGenericFilePenalty(
        results:        ScoringResult[],
        entityAnalysis: EntityAnalysisResult | null,
        keywords:       string[],
    ): ScoringResult[] {
        // Build set of entity-matched paths to exempt from penalty
        const exemptPaths = new Set<string>();
        if (entityAnalysis) {
            for (const m of entityAnalysis.entities) {
                if (m.relativePath && m.matchStatus !== 'NotFound') {
                    exemptPaths.add(m.relativePath);
                }
            }
        }

        const kwLower = new Set(keywords.map(k => k.toLowerCase()));

        const penalized = results.map(r => {
            const relPath = r.candidate.file.relativePath;
            if (!EntityMatchService.isGenericFile(relPath)) { return r; }
            if (exemptPaths.has(relPath)) { return r; }

            // Exempt if the file's stem is an explicit keyword
            const stem = EntityMatchService.fileStem(relPath);
            if (kwLower.has(stem)) { return r; }

            const penalizedScore = Math.round(r.finalScore * GENERIC_PENALTY_FACTOR);
            return { ...r, finalScore: penalizedScore };
        });

        return penalized.sort((a, b) =>
            b.finalScore !== a.finalScore
                ? b.finalScore - a.finalScore
                : b.confidence - a.confidence,
        );
    }

    /**
     * Returns the top-N most similar files/symbols to `name` regardless of
     * whether similarity crosses the fuzzy threshold.
     *
     * Used by the orchestrator to inject closest-match candidates when an
     * entity is NotFound, so the generated prompt can show semantic fallback
     * files rather than generic infrastructure files.
     *
     * @param name         The entity name to search for.
     * @param queryService Read-only workspace index gateway.
     * @param topN         Maximum number of results to return (default 3).
     */
    getTopSimilarFiles(
        name:         string,
        queryService: IWorkspaceQueryService,
        topN:         number = 3,
    ): Array<{ relativePath: string; matchName: string; similarity: number }> {
        const results: Array<{ relativePath: string; matchName: string; similarity: number }> = [];

        // Symbols first (class / interface / enum — highest semantic signal)
        const symbols = queryService.getAllSymbols();
        for (const s of symbols) {
            if (s.kind !== 'class' && s.kind !== 'interface' && s.kind !== 'enum') { continue; }
            const sim = strSimilarity(name, s.name);
            if (sim > 0) {
                results.push({ relativePath: s.relativePath, matchName: s.name, similarity: sim });
            }
        }

        // File stems as secondary fallback
        const files = queryService.getFiles();
        const seenPaths = new Set(results.map(r => r.relativePath));
        for (const f of files) {
            if (seenPaths.has(f.relativePath)) { continue; }
            const stem = EntityMatchService.fileStem(f.relativePath);
            if (stem.length < 3) { continue; }
            const sim = strSimilarity(name, stem);
            if (sim > 0) {
                results.push({ relativePath: f.relativePath, matchName: stem, similarity: sim });
            }
        }

        return results
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, topN);
    }

    // ── Private matching logic ────────────────────────────────────────────────

    private matchEntity(entity: IntentEntity, queryService: IWorkspaceQueryService): EntityMatch {
        const name = entity.value;

        // ── 1. Exact file-name match ──────────────────────────────────────────
        const fileMatch = this.exactFileMatch(name, queryService);
        if (fileMatch) {
            return {
                entityValue:   name,
                entityType:    entity.type,
                matchStatus:   'Exact',
                relativePath:  fileMatch,
                symbolName:    null,
                similarity:    100,
                boostScore:    BOOST_EXACT_FILE,
                closestMatch:  null,
                fallbackUsed:  false,
            };
        }

        // ── 2. Exact symbol match ─────────────────────────────────────────────
        const symMatch = this.exactSymbolMatch(name, queryService);
        if (symMatch) {
            const boost = EntityMatchService.symbolBoost(symMatch.kind);
            return {
                entityValue:   name,
                entityType:    entity.type,
                matchStatus:   'Exact',
                relativePath:  symMatch.relativePath,
                symbolName:    symMatch.name,
                similarity:    100,
                boostScore:    boost,
                closestMatch:  null,
                fallbackUsed:  false,
            };
        }

        // ── 3. Fuzzy match ────────────────────────────────────────────────────
        const fuzzy = this.fuzzyMatch(name, queryService);
        if (fuzzy && fuzzy.similarity >= FUZZY_THRESHOLD) {
            const fuzzyBoost = Math.round(fuzzy.similarity * 0.85);
            return {
                entityValue:   name,
                entityType:    entity.type,
                matchStatus:   'Fuzzy',
                relativePath:  fuzzy.relativePath,
                symbolName:    fuzzy.symbolName,
                similarity:    fuzzy.similarity,
                boostScore:    fuzzyBoost,
                closestMatch:  fuzzy.closestMatch,
                fallbackUsed:  true,
            };
        }

        // ── 4. Not found ──────────────────────────────────────────────────────
        return {
            ...this.notFoundMatch(entity),
            closestMatch: fuzzy?.closestMatch ?? null,
        };
    }

    /** Searches for a file whose stem exactly matches the entity (case-insensitive). */
    private exactFileMatch(name: string, queryService: IWorkspaceQueryService): string | null {
        const lowerName = name.toLowerCase();
        const files = queryService.getFiles();
        for (const f of files) {
            const stem = EntityMatchService.fileStem(f.relativePath);
            if (stem === lowerName) { return f.relativePath; }
        }
        return null;
    }

    /** Searches for a symbol (class/interface/namespace/method) with an exact name match. */
    private exactSymbolMatch(
        name:         string,
        queryService: IWorkspaceQueryService,
    ): { name: string; kind: string; relativePath: string } | null {
        const lower   = name.toLowerCase();
        const symbols = queryService.getAllSymbols();
        for (const s of symbols) {
            if (s.name.toLowerCase() === lower) {
                return { name: s.name, kind: s.kind, relativePath: s.relativePath };
            }
        }
        return null;
    }

    /**
     * Finds the most similar symbol or file stem among all indexed candidates.
     * Returns null if nothing above the FUZZY_THRESHOLD exists.
     */
    private fuzzyMatch(
        name:         string,
        queryService: IWorkspaceQueryService,
    ): { relativePath: string; symbolName: string | null; similarity: number; closestMatch: string } | null {
        let best: { relativePath: string; symbolName: string | null; similarity: number; closestMatch: string } | null = null;

        // Check symbols first (higher specificity than file names)
        const symbols = queryService.getAllSymbols();
        for (const s of symbols) {
            if (s.kind !== 'class' && s.kind !== 'interface' && s.kind !== 'enum') { continue; }
            const sim = strSimilarity(name, s.name);
            if (sim > (best?.similarity ?? 0)) {
                best = { relativePath: s.relativePath, symbolName: s.name, similarity: sim, closestMatch: s.name };
            }
        }

        // Check file stems as a fallback
        if (!best || best.similarity < FUZZY_THRESHOLD) {
            const files = queryService.getFiles();
            for (const f of files) {
                const stem = EntityMatchService.fileStem(f.relativePath);
                if (stem.length < 3) { continue; }
                const sim = strSimilarity(name, stem);
                if (sim > (best?.similarity ?? 0)) {
                    best = { relativePath: f.relativePath, symbolName: null, similarity: sim, closestMatch: stem };
                }
            }
        }

        return best;
    }

    private notFoundMatch(entity: IntentEntity): EntityMatch {
        return {
            entityValue:   entity.value,
            entityType:    entity.type,
            matchStatus:   'NotFound',
            relativePath:  null,
            symbolName:    null,
            similarity:    0,
            boostScore:    0,
            closestMatch:  null,
            fallbackUsed:  true,
        };
    }

    private buildFallbackMessage(matches: EntityMatch[]): string | null {
        const notFound = matches.filter(m => m.matchStatus === 'NotFound');
        if (notFound.length === 0) { return null; }

        const names = notFound.map(m => m.entityValue).join(', ');
        const hasFuzzy = matches.some(m => m.matchStatus === 'Fuzzy');

        const suggestion = hasFuzzy
            ? ' Showing the closest related files instead.'
            : ' No closely related files were found.';

        return notFound.length === 1
            ? `${notFound[0].entityValue} was not found in this workspace.${suggestion}`
            : `${names} were not found in this workspace.${suggestion}`;
    }

    // ── Private static utilities ──────────────────────────────────────────────

    private static fileStem(relativePath: string): string {
        const base = path.basename(relativePath);
        const dot  = base.lastIndexOf('.');
        return (dot > 0 ? base.slice(0, dot) : base).toLowerCase();
    }

    private static isGenericFile(relativePath: string): boolean {
        return GENERIC_FILE_STEMS.has(EntityMatchService.fileStem(relativePath));
    }

    private static symbolBoost(kind: string): number {
        switch (kind) {
            case 'class':     return BOOST_EXACT_CLASS;
            case 'interface': return BOOST_EXACT_INTERFACE;
            case 'enum':      return BOOST_EXACT_NAMESPACE;
            case 'method':
            case 'function':  return BOOST_EXACT_METHOD;
            default:          return BOOST_EXACT_CLASS;
        }
    }
}
