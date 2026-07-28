import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../../interfaces/smartcontext/ISmartContextGenerator';
import { ContextFile, ContextSectionType }                      from '../../../models/context/ContextFile';
import { ScoringResult }                                        from '../../../models/relevance/ScoringResult';
import { SmartContextSection }                                  from '../../../models/smartcontext/SmartContextSection';

const ROLE_DESCRIPTIONS: Record<ContextSectionType, string> = {
    'primary':            'Primary file — directly matches the prompt',
    'direct-dependency':  'Direct dependency of primary files',
    'interface':          'Interface definition',
    'implementation':     'Concrete implementation',
    'configuration':      'Configuration file',
    'shared-model':       'Shared data model',
    'supporting':         'Supporting file',
};

/**
 * Produces a compact file summary section.
 *
 * Generates: file purpose, primary role, top symbols, and basic statistics.
 * Always fires for every file in the context package.
 */
export class SummaryGenerator implements ISmartContextGenerator {

    readonly generatorId = 'SummaryGenerator';
    readonly priority    = 10;

    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null {
        const lines: string[] = [];

        lines.push(`File: ${contextFile.fileName}`);
        lines.push(`Role: ${ROLE_DESCRIPTIONS[contextFile.inclusionReason] ?? contextFile.inclusionReason}`);

        if (context.intentAnalysis?.primaryIntent) {
            lines.push(`Intent: ${context.intentAnalysis.primaryIntent}`);
        }

        // Purpose: prefer indexed summary, fall back to heuristic from file name
        const purpose = contextFile.summary?.purpose ?? this.inferPurpose(contextFile.fileName);
        if (purpose) {
            lines.push(`Purpose: ${purpose}`);
        }

        // Top symbols
        const symbols = contextFile.symbols.slice(0, 6);
        if (symbols.length > 0) {
            lines.push(`Symbols: ${symbols.join(', ')}`);
        }

        // Stats: show both budget-charged and original tokens for summarized files.
        const tokenDisplay = contextFile.isSummarized && contextFile.originalEstimatedTokens > contextFile.estimatedTokens
            ? `~${contextFile.estimatedTokens} (summary of ~${contextFile.originalEstimatedTokens})`
            : `~${contextFile.estimatedTokens}`;
        lines.push(`Lines: ${contextFile.lineCount} | Tokens: ${tokenDisplay} | Score: ${contextFile.relevanceScore}`);

        const content = lines.join('\n');
        return {
            generatorId: this.generatorId,
            title:       'Summary',
            content,
            tokens:      Math.ceil(content.length / 4),
            priority:    this.priority,
            itemCount:   1,
        };
    }

    private inferPurpose(fileName: string): string {
        const base = fileName.replace(/\.[^.]+$/, '').replace(/([A-Z])/g, ' $1').trim();
        return base;
    }
}
