import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../../interfaces/smartcontext/ISmartContextGenerator';
import { ContextFile }             from '../../../models/context/ContextFile';
import { ScoringResult }           from '../../../models/relevance/ScoringResult';
import { SmartContextSection }     from '../../../models/smartcontext/SmartContextSection';

/** Regex: match names that start with a lowercase letter (likely methods/functions). */
const METHOD_PATTERN = /^[a-z]/;

/**
 * Verbs that indicate a method is likely a simple getter/setter that should be excluded.
 * Only short names (< 20 chars) starting with these prefixes are filtered.
 */
const TRIVIAL_PREFIXES = /^(get|set|is|has|on)[A-Z]/;

/**
 * Produces a Methods section containing public, protected, and important async methods.
 *
 * Sources:
 * 1. ContextFileSummary.methods (if the file was summarised during context assembly)
 * 2. ContextFile.symbols filtered for method-like names
 *
 * Excludes trivial getters and setters with names shorter than 20 characters.
 */
export class MethodGenerator implements ISmartContextGenerator {

    readonly generatorId = 'MethodGenerator';
    readonly priority    = 40;

    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null {
        let methods: string[] = [];

        // Prefer the richer data from ContextFileSummary
        if (contextFile.summary && contextFile.summary.methods.length > 0) {
            methods = contextFile.summary.methods;
        } else {
            // Fall back to symbol heuristics
            methods = contextFile.symbols.filter(s => METHOD_PATTERN.test(s));
        }

        // Exclude trivial short getters/setters
        methods = methods.filter(m => !TRIVIAL_PREFIXES.test(m) || m.length >= 20);

        if (methods.length === 0) { return null; }

        const displayed = methods.slice(0, 12);
        const overflow  = methods.length - displayed.length;
        const lines     = displayed.map(m => `  - ${m}`);
        if (overflow > 0) { lines.push(`  ... ${overflow} more`); }

        const content = `Methods (${methods.length}):\n${lines.join('\n')}`;
        return {
            generatorId: this.generatorId,
            title:       'Methods',
            content,
            tokens:      Math.ceil(content.length / 4),
            priority:    this.priority,
            itemCount:   methods.length,
        };
    }
}
