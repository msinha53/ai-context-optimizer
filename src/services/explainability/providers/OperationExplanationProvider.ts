import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';

/**
 * Emits OperationMatch reasons when an operation detected in the prompt
 * is reflected in the file's path, name, or symbols.
 */
export class OperationExplanationProvider implements IExplanationProvider {

    readonly providerId = 'OperationExplanationProvider';
    readonly category   = ExplanationCategory.Operation;

    /** Lowercase keyword fragments associated with each operation name. */
    private static readonly OPERATION_SIGNALS: Readonly<Record<string, string[]>> = {
        fix:        ['fix', 'repair', 'patch', 'hotfix', 'bug', 'error', 'exception'],
        create:     ['create', 'factory', 'builder', 'generator', 'new'],
        update:     ['update', 'modify', 'edit', 'change', 'mutate'],
        delete:     ['delete', 'remove', 'destroy', 'purge', 'drop'],
        optimize:   ['optim', 'perf', 'cache', 'pool', 'batch'],
        explain:    ['explain', 'document', 'readme', 'comment'],
        analyze:    ['analys', 'report', 'audit', 'inspect'],
        find:       ['search', 'find', 'query', 'lookup', 'index'],
        generate:   ['generat', 'scaffold', 'template'],
        compare:    ['compare', 'diff', 'version'],
        refactor:   ['refactor', 'clean', 'simplif', 'restructure'],
        navigate:   ['navigate', 'router', 'route'],
        implement:  ['implement', 'concrete', 'base'],
    };

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const ia = context.intentAnalysis;
        if (!ia || ia.operations.length === 0) { return []; }

        const reasons: ExplanationReason[] = [];
        const file      = candidate.candidate.file;
        const pathLower  = file.relativePath.toLowerCase();
        // Symbols from context package
        const ctxFile = context.contextPackage.sections
            .flatMap(s => s.files)
            .find(f => f.relativePath === file.relativePath);
        const symbolsStr = (ctxFile?.symbols ?? []).join(' ').toLowerCase();
        const searchable = pathLower + ' ' + symbolsStr;
        const emitted    = new Set<string>();

        for (const op of ia.operations) {
            const opKey   = op.toLowerCase();
            if (emitted.has(opKey)) { continue; }

            const signals = OperationExplanationProvider.OPERATION_SIGNALS[opKey] ?? [opKey];
            const matched = signals.find(sig => searchable.includes(sig));

            if (matched) {
                emitted.add(opKey);
                reasons.push({
                    category:   ExplanationCategory.Operation,
                    reasonType: ExplanationReasonType.OperationMatch,
                    reason:     `Operation: ${op}`,
                    confidence: 75,
                    evidence:   `"${matched}" in ${file.fileName}`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.Operation],
                });
            }
        }

        return reasons;
    }
}
