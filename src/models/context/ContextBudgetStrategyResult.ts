import { TargetScope } from './TargetScope';

/**
 * The three adaptive budget modes driven by entity detection confidence
 * and count.
 */
export enum BudgetMode {
    /**
     * Exactly one entity detected with high confidence (≥ 90 %).
     * Applies tight file / token limits and dependency-guided selection.
     */
    SingleEntity = 'SingleEntity',

    /**
     * Two or more explicit entities detected.
     * Applies moderate file / token limits.
     */
    MultiEntity  = 'MultiEntity',

    /**
     * No specific entity detected, or a broad / workspace-wide operation.
     * Falls back to the current default limits.
     */
    BroadTask    = 'BroadTask',
}

/**
 * The complete result produced by ContextBudgetStrategy.
 *
 * Consumed by:
 *  - AIRelevanceOrchestrator  (to override tokenBudget + maxFiles before Phase 4)
 *  - CopilotPromptFormatters  (to render the Target Entity and Context Strategy sections)
 *  - Dashboard                (to display budget metrics)
 */
export interface ContextBudgetStrategyResult {
    /** Which budget mode was selected. */
    readonly mode:              BudgetMode;

    /** Inferred scope of the user's target. */
    readonly targetScope:       TargetScope;

    /** Maximum files to include in the context package for this strategy. */
    readonly maxFiles:          number;

    /**
     * Maximum tokens for this strategy.
     * 0 means "use the current default (no change)".
     */
    readonly maxTokens:         number;

    // ── Single-entity fields ─────────────────────────────────────────────────

    /** Primary entity name, or null when not in SingleEntity mode. */
    readonly entityName:        string | null;

    /** Entity type label (Class, Interface, File, Namespace, …), or null. */
    readonly entityType:        string | null;

    /**
     * Workspace-relative path of the primary file for the entity.
     * Null when the entity could not be located in the workspace.
     */
    readonly primaryFile:       string | null;

    /** Detection confidence 0 – 100. */
    readonly entityConfidence:  number;

    /** How the entity was matched: 'Exact' | 'Fuzzy' | 'None'. */
    readonly matchType:         'Exact' | 'Fuzzy' | 'None';

    // ── Multi-entity fields ──────────────────────────────────────────────────

    /** Names of all detected entities (populated for MultiEntity mode). */
    readonly entityNames:       string[];
}
