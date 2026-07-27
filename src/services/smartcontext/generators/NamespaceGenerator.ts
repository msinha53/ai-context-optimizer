import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../../interfaces/smartcontext/ISmartContextGenerator';
import { ContextFile }         from '../../../models/context/ContextFile';
import { ScoringResult }       from '../../../models/relevance/ScoringResult';
import { SmartContextSection } from '../../../models/smartcontext/SmartContextSection';

/**
 * Produces a Namespace/Module section by inferring the logical namespace
 * from the file's directory path.
 *
 * Only fires when two or more sibling files appear in the same folder
 * within the context package — avoids generating noise for isolated files.
 */
export class NamespaceGenerator implements ISmartContextGenerator {

    readonly generatorId = 'NamespaceGenerator';
    readonly priority    = 60;

    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null {
        const normalized = contextFile.relativePath.replace(/\\/g, '/');
        const segments   = normalized.split('/');

        // Need at least one directory segment
        if (segments.length < 2) { return null; }

        const folder        = segments.slice(0, -1).join('/');
        const namespaceDots = segments.slice(0, -1).join('.');

        // Count sibling files in context package (including this file)
        const allContextFiles = context.contextPackage.sections.flatMap(s => s.files);
        const siblings = allContextFiles.filter(f => {
            const norm = f.relativePath.replace(/\\/g, '/');
            return norm.startsWith(folder + '/') && norm !== normalized;
        });

        if (siblings.length === 0) { return null; }

        const siblingNames = siblings.slice(0, 5).map(f => `  · ${f.fileName}`);
        const overflow     = siblings.length - siblingNames.length;
        if (overflow > 0) { siblingNames.push(`  ... ${overflow} more`); }

        const content = [
            `Namespace: ${namespaceDots}`,
            `Siblings in context (${siblings.length}):`,
            ...siblingNames,
        ].join('\n');

        return {
            generatorId: this.generatorId,
            title:       'Namespace',
            content,
            tokens:      Math.ceil(content.length / 4),
            priority:    this.priority,
            itemCount:   siblings.length,
        };
    }
}
