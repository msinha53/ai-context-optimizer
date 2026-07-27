/**
 * Canonical ranking priority constants for the AI relevance pipeline.
 *
 * All boost scores, penalty factors, and thresholds are defined here so
 * they are never duplicated across services.  Any service that needs to
 * apply a score override must import from this file.
 *
 * Sprint 3.5 — Phase 3: Ranking stabilisation.
 */

// ── Entity match boost scores ─────────────────────────────────────────────────

/** Exact file-name match (stem equals entity name).  Always top ranked. */
export const BOOST_EXACT_FILE      = 100;
/** Exact class symbol match. */
export const BOOST_EXACT_CLASS     = 95;
/** Exact interface symbol match. */
export const BOOST_EXACT_INTERFACE = 90;
/** Exact namespace/enum match. */
export const BOOST_EXACT_NAMESPACE = 85;
/** Exact method/function symbol match. */
export const BOOST_EXACT_METHOD    = 80;

// ── Fallback / similarity thresholds ─────────────────────────────────────────

/**
 * Minimum Levenshtein similarity (0–100) required for a Fuzzy entity match.
 * Results below this threshold are classified as NotFound.
 */
export const FUZZY_MATCH_THRESHOLD = 65;

/**
 * Multiplier applied to `similarity` when building a fuzzy boost score.
 * fuzzyBoost = round(similarity × FUZZY_BOOST_FACTOR).
 */
export const FUZZY_BOOST_FACTOR = 0.85;

/**
 * Multiplier applied to fallback (NotFound) injection scores.
 * fallbackScore = round(similarity × FALLBACK_SCORE_FACTOR).
 */
export const FALLBACK_SCORE_FACTOR = 0.60;

// ── Generic file penalty ──────────────────────────────────────────────────────

/**
 * Fraction of the score retained by generic infrastructure files
 * (extension.ts, index.ts, main.ts, …) when they are not entity-matched.
 *
 * 0.50 → files lose 50% of their score; they cannot rank above an entity
 * match that was boosted to ≥ 80.
 */
export const GENERIC_PENALTY_FACTOR = 0.50;

// ── Generic file stems ────────────────────────────────────────────────────────

/**
 * File name stems (without extension, lower-case) that are considered
 * generic infrastructure and subject to `GENERIC_PENALTY_FACTOR`.
 */
export const GENERIC_FILE_STEMS: ReadonlySet<string> = new Set([
    'extension', 'index', 'main', 'app', 'constants', 'types',
    'helpers', 'utils', 'logger', 'configuration', 'config',
    'global', 'shared', 'common', 'program', 'startup',
]);

// ── Priority order (documentation) ───────────────────────────────────────────
/**
 * Final ranking priority order (highest → lowest):
 *
 *  1. Exact entity file match     (BOOST_EXACT_FILE      = 100)
 *  2. Exact class symbol          (BOOST_EXACT_CLASS     = 95)
 *  3. Exact interface symbol      (BOOST_EXACT_INTERFACE = 90)
 *  4. Exact namespace/enum        (BOOST_EXACT_NAMESPACE = 85)
 *  5. Fuzzy entity match          (similarity × 0.85 ≤ 84)
 *  6. Keyword/dependency scoring  (RelevanceEngine output, 0–100)
 *  7. Generic infrastructure      (keyword score × GENERIC_PENALTY_FACTOR)
 */
export const RANKING_PRIORITY_DOC = null;   // marker for above comment
