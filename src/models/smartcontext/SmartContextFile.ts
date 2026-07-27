import { ContextSectionType } from '../context/ContextFile';
import { SmartContextSection } from './SmartContextSection';

/**
 * AI-optimised representation of a single context file.
 *
 * Instead of forwarding raw file content, the Smart Context engine
 * replaces each file with a compact collection of structured sections
 * (summary, methods, dependencies, etc.) that consume far fewer tokens
 * while preserving the information an AI model needs.
 */
export interface SmartContextFile {
    readonly relativePath:    string;
    readonly fileName:        string;
    readonly language:        string;
    /** Section category inherited from the Context Assembly phase. */
    readonly sectionType:     ContextSectionType;
    /** Relevance score 0–100 inherited from the Ranking phase. */
    readonly relevanceScore:  number;
    /** Ordered sections produced by all generators, sorted ascending by priority. */
    readonly sections:        SmartContextSection[];
    /** Estimated token cost of all sections combined. */
    readonly estimatedTokens: number;
    /** Original estimated token count from the Context Assembly phase. */
    readonly originalTokens:  number;
    /** Percentage reduction: (original − estimated) / original × 100. */
    readonly reductionPct:    number;
}
