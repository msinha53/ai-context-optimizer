/**
 * Immutable diagnostics report produced at the end of every pipeline run.
 *
 * This is a pure data model — it contains no logic and imposes no coupling
 * on the services that populate it.  The orchestrator constructs one instance
 * per run and attaches it to `AIResponse.diagnostics`.
 *
 * Sprint 3.5 — Phase 6: Internal diagnostics model.
 */

// ── Per-phase timing ──────────────────────────────────────────────────────────

export interface PhaseTimings {
    /** Phase 0 — Intent Analysis (ms). */
    readonly intentAnalysisMs: number;
    /** Phase 1 — Keyword Extraction (ms). */
    readonly keywordExtractionMs: number;
    /** Phase 2 — Candidate Generation (ms). */
    readonly candidateRetrievalMs: number;
    /** Phase 2.5 — Semantic Candidate Discovery (ms). */
    readonly semanticDiscoveryMs: number;
    /** Phase 3 — Relevance Ranking (ms). */
    readonly rankingMs: number;
    /** Phase 3.5 — Entity Re-ranking (ms). */
    readonly entityRankingMs: number;
    /** Phase 3.6 — Budget Strategy selection (ms). */
    readonly budgetStrategyMs: number;
    /** Phase 3.7 — Dependency-Aware Re-ranking (ms). */
    readonly dependencyRankingMs: number;
    /** Phase 4 — Context Assembly (ms). */
    readonly assemblyMs: number;
    /** Phase 5 — Explainability (ms). */
    readonly explainabilityMs: number;
    /** Phase 6 — Smart Context Generation (ms). */
    readonly smartContextMs: number;
    /** Phase 7 — Pipeline Validation (ms). */
    readonly validationMs: number;
    /** Total end-to-end pipeline time (ms). */
    readonly totalMs: number;
}

// ── Candidate counts ──────────────────────────────────────────────────────────

export interface CandidateCounts {
    /** Raw candidate count before dedup (from all providers). */
    readonly beforeDedup: number;
    /** Unique candidates after dedup. */
    readonly afterDedup: number;
    /** Candidates removed by the exclusion filter. */
    readonly excludedByRule: number;
    /** Candidates supplied to the relevance engine. */
    readonly afterFiltering: number;
    /** Final ranked candidates returned to the caller. */
    readonly finalRanked: number;
    /** Files injected by Phase 3.5 entity matching (Step A + B). */
    readonly entityInjected: number;
}

// ── Ranking diagnostics ───────────────────────────────────────────────────────

/** Per-file ranking breakdown for diagnostics. */
export interface FileRankingDiagnostic {
    readonly relativePath:    string;
    readonly role:            string;   // FileRole value
    readonly rankingSource:   'Entity' | 'Dependency' | 'Semantic' | 'Hybrid';
    readonly entityScore:     number;
    readonly dependencyScore: number;
    readonly semanticScore:   number;
    readonly finalScore:      number;
    readonly dependencyDistance: number; // 0 = primary, 1 = direct dep, 2 = transitive, -1 = unrelated
}

export interface RankingDiagnostics {
    /** Number of entity boost scores applied (Exact or Fuzzy). */
    readonly entityBoostsApplied: number;
    /** Number of generic-file penalties applied. */
    readonly genericPenaltiesApplied: number;
    /** Top-5 file paths with their final scores. */
    readonly topFiles: ReadonlyArray<{ relativePath: string; finalScore: number }>;
    /** Per-file ranking breakdown for SingleClass scope (empty for other scopes). */
    readonly perFileDetails: ReadonlyArray<FileRankingDiagnostic>;
    /** Whether dependency-aware re-ranking was applied. */
    readonly dependencyRankingApplied: boolean;
}

// ── Context / token stats ─────────────────────────────────────────────────────

export interface ContextStats {
    /** Number of files included in the assembled context. */
    readonly filesIncluded: number;
    /** Estimated token count of the assembled context. */
    readonly estimatedTokens: number;
    /** Token budget supplied in the request. */
    readonly tokenBudget: number;
    /** Percentage of token budget consumed (0–100). */
    readonly budgetConsumedPct: number;
}

// ── Entity analysis summary ───────────────────────────────────────────────────

export interface EntityDiagnostics {
    /** Total entities extracted from the prompt. */
    readonly totalExtracted: number;
    /** Entities resolved to an exact file/symbol match. */
    readonly exactMatches: number;
    /** Entities resolved via fuzzy similarity. */
    readonly fuzzyMatches: number;
    /** Entities with no match found in the index. */
    readonly notFound: number;
    /** Fallback (closest-match) files injected for NotFound entities. */
    readonly fallbackFilesInjected: number;
}

// ── Root report ───────────────────────────────────────────────────────────────

/**
 * Full diagnostics report for a single pipeline run.
 *
 * Attach to `AIResponse.diagnostics`.  All fields are `readonly` to prevent
 * accidental mutation after construction.
 */
export interface PipelineDiagnosticsReport {
    /** Semantic pipeline version at the time of this run. */
    readonly pipelineVersion: string;
    /** ISO-8601 timestamp of when the run started. */
    readonly startedAt: string;
    /** User prompt (first 120 chars) for correlation in logs. */
    readonly promptPreview: string;
    /** Intent type detected by Phase 0, or `null` if detection failed. */
    readonly detectedIntent: string | null;
    /** Confidence score (0–100) from intent analysis. */
    readonly intentConfidence: number;
    /** Number of keywords supplied to Phase 2 candidate generation. */
    readonly keywordCount: number;
    /** Per-phase timing breakdown. */
    readonly timings: PhaseTimings;
    /** Candidate count breakdown across pipeline phases. */
    readonly candidateCounts: CandidateCounts;
    /** Ranking boost / penalty details. */
    readonly rankingDiagnostics: RankingDiagnostics;
    /** Assembled context / token stats. */
    readonly contextStats: ContextStats;
    /** Entity analysis summary. */
    readonly entityDiagnostics: EntityDiagnostics;
    /** Whether the pipeline ran to completion (`true`) or was partially cancelled/errored. */
    readonly completed: boolean;
}
