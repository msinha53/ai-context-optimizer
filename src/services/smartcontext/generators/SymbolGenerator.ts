import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../../interfaces/smartcontext/ISmartContextGenerator';
import { ContextFile }         from '../../../models/context/ContextFile';
import { ScoringResult }       from '../../../models/relevance/ScoringResult';
import { SmartContextSection } from '../../../models/smartcontext/SmartContextSection';

/**
 * Produces a categorised Symbols section (classes, interfaces, constants, functions).
 *
 * Reuses the Workspace Semantic Index data surfaced through ContextFile.symbols.
 * Never accesses the filesystem.
 *
 * Symbol categorisation heuristics:
 * - PascalCase starting with 'I' (length > 2) → Interface
 * - ALL_CAPS_WITH_UNDERSCORES (length > 1)     → Constant/Enum
 * - PascalCase (not I prefix)                  → Class/Record/Struct
 * - camelCase                                  → Function/Method
 */
export class SymbolGenerator implements ISmartContextGenerator {

    readonly generatorId = 'SymbolGenerator';
    readonly priority    = 70;

    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null {
        const all = contextFile.symbols;
        if (all.length === 0) { return null; }

        const classes   = all.filter(s => /^[A-Z]/.test(s) && !(s.startsWith('I') && /[A-Z]/.test(s[1] ?? '')));
        const ifaces    = all.filter(s => s.startsWith('I') && s.length > 2 && /[A-Z]/.test(s[1]));
        const constants = all.filter(s => /^[A-Z_]{2,}$/.test(s));
        const funcs     = all.filter(s => /^[a-z]/.test(s));

        const lines: string[] = [];
        if (classes.length   > 0) { lines.push(`Classes:    ${classes.slice(0, 5).join(', ')}`); }
        if (ifaces.length    > 0) { lines.push(`Interfaces: ${ifaces.slice(0, 5).join(', ')}`); }
        if (constants.length > 0) { lines.push(`Constants:  ${constants.slice(0, 5).join(', ')}`); }
        if (funcs.length     > 0) { lines.push(`Functions:  ${funcs.slice(0, 4).join(', ')}`); }

        if (lines.length === 0) { return null; }

        const content = `Symbols (${all.length} total):\n${lines.join('\n')}`;
        return {
            generatorId: this.generatorId,
            title:       'Symbols',
            content,
            tokens:      Math.ceil(content.length / 4),
            priority:    this.priority,
            itemCount:   all.length,
        };
    }
}
