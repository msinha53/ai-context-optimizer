import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../../interfaces/smartcontext/ISmartContextGenerator';
import { ContextFile }         from '../../../models/context/ContextFile';
import { ScoringResult }       from '../../../models/relevance/ScoringResult';
import { SmartContextSection } from '../../../models/smartcontext/SmartContextSection';

/**
 * Produces an Implementations section for concrete implementation files.
 *
 * Fires only when inclusionReason is 'implementation'.
 * Identifies which classes implement interfaces based on naming conventions
 * and ContextFileSummary data.
 */
export class ImplementationGenerator implements ISmartContextGenerator {

    readonly generatorId = 'ImplementationGenerator';
    readonly priority    = 30;

    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null {
        if (contextFile.inclusionReason !== 'implementation') { return null; }

        // Prefer ContextFileSummary.classes if available
        const classes: string[] = contextFile.summary?.classes?.length
            ? contextFile.summary.classes
            : contextFile.symbols.filter(s =>
                /^[A-Z]/.test(s) &&
                !(s.startsWith('I') && s.length > 2 && /[A-Z]/.test(s[1]))
            );

        if (classes.length === 0) { return null; }

        const displayed = classes.slice(0, 6);
        const overflow  = classes.length - displayed.length;

        // Identify interfaces this implementation likely satisfies
        const allContextSymbols = new Set(
            context.contextPackage.sections.flatMap(s => s.files.flatMap(f => f.symbols))
        );
        const lines = displayed.map(cls => {
            const ifaceName = `I${cls}`;
            const implements_ = allContextSymbols.has(ifaceName) ? ` implements ${ifaceName}` : '';
            return `  ▶ ${cls}${implements_}`;
        });
        if (overflow > 0) { lines.push(`  ... ${overflow} more`); }

        const content = `Implementations (${classes.length}):\n${lines.join('\n')}`;
        return {
            generatorId: this.generatorId,
            title:       'Implementations',
            content,
            tokens:      Math.ceil(content.length / 4),
            priority:    this.priority,
            itemCount:   classes.length,
        };
    }
}
