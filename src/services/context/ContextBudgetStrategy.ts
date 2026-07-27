import { IntentAnalysis }            from '../../models/intent/IntentAnalysis';
import { EntityAnalysisResult }      from '../../models/relevance/EntityMatchResult';
import { EntityType, IntentEntity }  from '../../models/intent/IntentEntity';
import { BudgetMode, ContextBudgetStrategyResult } from '../../models/context/ContextBudgetStrategyResult';
import { TargetScope }               from '../../models/context/TargetScope';

// ── Budget constants ──────────────────────────────────────────────────────────

/** Single-entity: very tight budget — keep context laser-focused. */
const SINGLE_ENTITY_MAX_FILES  = 6;
const SINGLE_ENTITY_MAX_TOKENS = 6_000;

/** Multi-entity: moderate budget for two or more explicit services. */
const MULTI_ENTITY_MAX_FILES   = 12;
const MULTI_ENTITY_MAX_TOKENS  = 10_000;

/**
 * Broad-task budget: 0 means "use the current AIRequest.tokenBudget unchanged".
 * maxFiles falls back to ContextAssemblyOptions.maxFiles (30).
 */
const BROAD_TASK_MAX_FILES  = 30;
const BROAD_TASK_MAX_TOKENS = 0;

/** Minimum confidence threshold to treat an entity as "high-confidence". */
const HIGH_CONFIDENCE_THRESHOLD = 90;

/**
 * Selects an adaptive context budget strategy for the current pipeline run.
 *
 * Selection rules (evaluated top-to-bottom, first match wins):
 *
 *  1. SingleEntity  — exactly one entity in the prompt, entity has an Exact
 *     or Fuzzy match in the workspace, and confidence ≥ 90 %.
 *
 *  2. MultiEntity   — two or more entities detected, at least one of which
 *     is matched (Exact or Fuzzy) in the workspace.
 *
 *  3. BroadTask     — everything else (no entities, or low-confidence
 *     single entity, or workspace-wide intent).
 *
 * Pure static class — no state, no injected dependencies.
 */
export class ContextBudgetStrategy {

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Selects and returns the appropriate budget strategy for this pipeline run.
     *
     * @param intentAnalysis  - Phase 0 result. May be null on internal error.
     * @param entityAnalysis  - Phase 3.5 result. Null when no entities were
     *                          extracted from the prompt.
     */
    static select(
        intentAnalysis: IntentAnalysis | null,
        entityAnalysis: EntityAnalysisResult | null,
    ): ContextBudgetStrategyResult {

        const entities    = intentAnalysis?.entities ?? [];
        const matchedEntities = entityAnalysis?.entities.filter(
            e => e.matchStatus === 'Exact' || e.matchStatus === 'Fuzzy',
        ) ?? [];

        // ── Rule 1: SingleEntity ───────────────────────────────────────────
        if (
            entities.length === 1 &&
            matchedEntities.length === 1 &&
            matchedEntities[0].similarity >= HIGH_CONFIDENCE_THRESHOLD
        ) {
            return ContextBudgetStrategy._singleEntityResult(
                entities[0],
                matchedEntities[0].relativePath,
                matchedEntities[0].similarity,
                matchedEntities[0].matchStatus === 'Exact' ? 'Exact' : 'Fuzzy',
            );
        }

        // ── Rule 2: MultiEntity ────────────────────────────────────────────
        if (entities.length >= 2 && matchedEntities.length >= 1) {
            return ContextBudgetStrategy._multiEntityResult(
                entities.map(e => e.value),
            );
        }

        // ── Rule 3: BroadTask (fallback) ───────────────────────────────────
        return ContextBudgetStrategy._broadTaskResult();
    }

    // ── Scope detection ───────────────────────────────────────────────────────

    /**
     * Infers the TargetScope from entity information.
     *
     * Rules (evaluated top-to-bottom, first match wins):
     *  - One entity of type FileName           → SingleFile
     *  - One entity of type ClassName/Interface → SingleClass
     *  - One entity of type Namespace/Folder   → Module
     *  - Two or more entities                  → MultiComponent
     *  - No entity                             → Workspace
     */
    static inferScope(entities: IntentEntity[]): TargetScope {
        if (entities.length === 0) { return TargetScope.Workspace; }
        if (entities.length >= 2)  { return TargetScope.MultiComponent; }

        const e = entities[0];
        switch (e.type) {
            case EntityType.FileName:
                return TargetScope.SingleFile;
            case EntityType.ClassName:
            case EntityType.Interface:
                return TargetScope.SingleClass;
            case EntityType.Namespace:
            case EntityType.Folder:
                return TargetScope.Module;
            default:
                return TargetScope.SingleClass;
        }
    }

    // ── Private builders ──────────────────────────────────────────────────────

    private static _singleEntityResult(
        entity:      IntentEntity,
        primaryFile: string | null,
        confidence:  number,
        matchType:   'Exact' | 'Fuzzy',
    ): ContextBudgetStrategyResult {
        return {
            mode:             BudgetMode.SingleEntity,
            targetScope:      ContextBudgetStrategy.inferScope([entity]),
            maxFiles:         SINGLE_ENTITY_MAX_FILES,
            maxTokens:        SINGLE_ENTITY_MAX_TOKENS,
            entityName:       entity.value,
            entityType:       ContextBudgetStrategy._entityTypeLabel(entity.type),
            primaryFile,
            entityConfidence: confidence,
            matchType,
            entityNames:      [entity.value],
        };
    }

    private static _multiEntityResult(names: string[]): ContextBudgetStrategyResult {
        return {
            mode:             BudgetMode.MultiEntity,
            targetScope:      TargetScope.MultiComponent,
            maxFiles:         MULTI_ENTITY_MAX_FILES,
            maxTokens:        MULTI_ENTITY_MAX_TOKENS,
            entityName:       null,
            entityType:       null,
            primaryFile:      null,
            entityConfidence: 0,
            matchType:        'None',
            entityNames:      names,
        };
    }

    private static _broadTaskResult(): ContextBudgetStrategyResult {
        return {
            mode:             BudgetMode.BroadTask,
            targetScope:      TargetScope.Workspace,
            maxFiles:         BROAD_TASK_MAX_FILES,
            maxTokens:        BROAD_TASK_MAX_TOKENS,
            entityName:       null,
            entityType:       null,
            primaryFile:      null,
            entityConfidence: 0,
            matchType:        'None',
            entityNames:      [],
        };
    }

    /** Returns a human-readable label for an EntityType. */
    private static _entityTypeLabel(type: EntityType): string {
        switch (type) {
            case EntityType.FileName:    return 'File';
            case EntityType.ClassName:   return 'Class';
            case EntityType.Interface:   return 'Interface';
            case EntityType.Namespace:   return 'Namespace';
            case EntityType.Method:      return 'Method';
            case EntityType.ConfigKey:   return 'Config Key';
            case EntityType.Folder:      return 'Folder';
            case EntityType.Project:     return 'Project';
            default:                     return 'Symbol';
        }
    }
}
