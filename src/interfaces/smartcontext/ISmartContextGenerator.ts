import { ContextFile }         from '../../models/context/ContextFile';
import { ContextPackage }      from '../../models/context/ContextPackage';
import { IntentAnalysis }      from '../../models/intent/IntentAnalysis';
import { ScoringResult }       from '../../models/relevance/ScoringResult';
import { SmartContextSection } from '../../models/smartcontext/SmartContextSection';

/**
 * Read-only context passed to every ISmartContextGenerator.generate() call.
 *
 * Contains all upstream pipeline outputs so generators can produce
 * evidence-based sections without re-computing any scores or re-reading files.
 */
export interface SmartContextGeneratorContext {
    /** Original user prompt. */
    readonly prompt:          string;
    /** Intent analysis from Phase 0 (may be null). */
    readonly intentAnalysis:  IntentAnalysis | null;
    /** Assembled context package from Phase 4 (all sections). */
    readonly contextPackage:  ContextPackage;
    /** All ranked candidates from Phase 3, sorted descending by score. */
    readonly allRankedFiles:  ScoringResult[];
}

/**
 * A single, focused context generator.
 *
 * Each generator is responsible for exactly ONE type of information
 * (summary, methods, dependencies, etc.) for one file.
 *
 * Contracts:
 * - MUST NOT access the filesystem directly.
 * - MUST NOT re-score or re-rank candidates.
 * - MUST return null (never throw) when it produces no output for a file.
 * - MUST be stateless with respect to the ContextFile — all shared state is in the context.
 *
 * Open/Closed Principle:
 * Adding a new generator requires injecting it into SmartContextGenerationService —
 * ZERO changes inside SmartContextGenerationService itself.
 *
 * Future-ready: additional generator types (Markdown, HTML, Mermaid, LLM, etc.)
 * can be added by implementing this interface and registering in extension.ts.
 */
export interface ISmartContextGenerator {
    /** Unique identifier used for logging, caching, and deduplication. */
    readonly generatorId: string;
    /**
     * Section ordering priority.
     * Lower values appear earlier in the output.
     * Suggested scale:
     *   10  Summary    (always first)
     *   20  Interfaces
     *   30  Implementations
     *   40  Methods
     *   50  Dependencies
     *   60  Namespaces
     *   70  Symbols
     *   80  Configuration
     */
    readonly priority:    number;
    /**
     * Generates zero or one SmartContextSection for the given file.
     *
     * @param contextFile   - The ContextFile from the assembled context package.
     * @param scoringResult - The matching ScoringResult (null if not found).
     * @param context       - All upstream pipeline outputs (immutable).
     * @returns             - A populated section, or null if this generator
     *                        has nothing to contribute for this file.
     */
    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null;
}
