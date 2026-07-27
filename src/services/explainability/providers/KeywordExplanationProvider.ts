import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';

/**
 * Emits KeywordMatch / SynonymMatch reasons when intent keywords appear
 * in the file's path, name, class names, interfaces, or method names.
 */
export class KeywordExplanationProvider implements IExplanationProvider {

    readonly providerId = 'KeywordExplanationProvider';
    readonly category   = ExplanationCategory.Keyword;

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const ia = context.intentAnalysis;
        if (!ia || ia.keywords.length === 0) { return []; }

        const reasons: ExplanationReason[] = [];
        const file     = candidate.candidate.file;
        const pathLower = file.relativePath.toLowerCase();

        // Resolve symbols from the context package (ContextFile has a symbols array)
        const ctxFile = context.contextPackage.sections
            .flatMap(s => s.files)
            .find(f => f.relativePath === file.relativePath);
        const ctxSymbols = ctxFile?.symbols ?? [];

        const symbolSet = new Set<string>(ctxSymbols.map((s: string) => s.toLowerCase()));

        const emittedTerms = new Set<string>();

        for (const kw of ia.keywords) {
            const term = kw.canonical.toLowerCase();
            if (term.length < 2 || emittedTerms.has(term)) { continue; }

            const inPath    = pathLower.includes(term);
            const inSymbols = symbolSet.has(term) ||
                              [...symbolSet].some(s => s.includes(term));

            if (inPath || inSymbols) {
                emittedTerms.add(term);
                reasons.push({
                    category:   ExplanationCategory.Keyword,
                    reasonType: kw.isSynonym
                        ? ExplanationReasonType.SynonymMatch
                        : ExplanationReasonType.KeywordMatch,
                    reason:     `Keyword: ${term}`,
                    confidence: 70,
                    evidence:   inSymbols
                        ? `Symbol containing "${term}"`
                        : `Path contains "${term}"`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.Keyword],
                });
            }
        }

        return reasons;
    }
}
