import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../../interfaces/smartcontext/ISmartContextGenerator';
import { ContextFile }         from '../../../models/context/ContextFile';
import { ScoringResult }       from '../../../models/relevance/ScoringResult';
import { SmartContextSection } from '../../../models/smartcontext/SmartContextSection';

/**
 * Produces an Interfaces section listing interface symbols defined in the file.
 *
 * Fires when:
 * - The file's inclusionReason is 'interface', OR
 * - The file defines symbols that match interface naming conventions
 *   (e.g. IAuthService, ILogger, UserContract).
 */
export class InterfaceGenerator implements ISmartContextGenerator {

    readonly generatorId = 'InterfaceGenerator';
    readonly priority    = 20;

    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null {
        const isInterfaceFile = contextFile.inclusionReason === 'interface';

        // Detect interface-like symbols
        const ifaces = contextFile.symbols.filter(s =>
            (s.startsWith('I') && s.length > 2 && /[A-Z]/.test(s[1])) ||
            s.endsWith('Interface') ||
            s.endsWith('Contract') ||
            s.endsWith('Abstraction')
        );

        if (!isInterfaceFile && ifaces.length === 0) { return null; }

        const symbols  = isInterfaceFile ? contextFile.symbols.slice(0, 8) : ifaces.slice(0, 8);
        const overflow = Math.max(0, contextFile.symbols.length - symbols.length);

        const lines = symbols.map(i => `  ◆ ${i}`);
        if (overflow > 0) { lines.push(`  ... ${overflow} more`); }

        const content = `Interfaces (${symbols.length + overflow}):\n${lines.join('\n')}`;
        return {
            generatorId: this.generatorId,
            title:       'Interfaces',
            content,
            tokens:      Math.ceil(content.length / 4),
            priority:    this.priority,
            itemCount:   symbols.length,
        };
    }
}
