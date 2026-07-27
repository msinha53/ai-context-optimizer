import { ContextRequest }         from '../../models/context/ContextRequest';
import { ContextPackage }         from '../../models/context/ContextPackage';
import { ContextBudget }          from '../../models/context/ContextBudget';
import { ContextAssemblyOptions } from '../../models/context/ContextAssemblyOptions';
import { TokenBudget }            from '../../models/context/ContextBudget';

/**
 * Assembles a ranked list of file candidates into an optimised, budgeted
 * AI context package.
 *
 * Constraints:
 * - MUST NOT access the filesystem.
 * - MUST NOT parse source files.
 * - MUST NOT trigger indexing, graph builds, or relevance scoring.
 * - Uses estimatedTokenCount from the semantic index for all budgeting.
 * - Produces deterministic output for the same inputs.
 */
export interface IContextAssemblyService {
    /**
     * Assembles a context package from pre-ranked candidates.
     * Applies token budgeting, section ordering, deduplication, and
     * optional file summarisation.  Results are cached when a cache is
     * configured.
     */
    assemble(request: ContextRequest): ContextPackage;

    /** Returns the default assembly options for this service instance. */
    getDefaultOptions(): ContextAssemblyOptions;

    /**
     * Creates a ContextBudget from a preset or arbitrary token limit.
     *
     * @param maxTokens          - Total token ceiling.
     * @param reservedForPrompt  - Tokens to reserve for the prompt text.
     *                             When 0, the service estimates from prompt length.
     */
    createBudget(maxTokens: number, reservedForPrompt?: number): ContextBudget;

    /** Convenience method for creating a budget from a TokenBudget preset. */
    createPresetBudget(preset: TokenBudget): ContextBudget;

    /**
     * Exports an assembled package in the given format string.
     * Delegates to the registered IContextExporter for that format.
     * Returns an empty string and logs a warning when the format is unknown.
     */
    exportAs(pkg: ContextPackage, format: string): string;
}
