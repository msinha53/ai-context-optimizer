import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';

/**
 * Emits Symbol-category reasons by inspecting the file's class, interface,
 * and method lists from the workspace index.
 *
 * Produces up to three reasons per file:
 *  - ImplementationMatch  : the file implements an interface present in the context
 *  - InterfaceMatch       : the file IS an interface referenced by other context files
 *  - NamespaceMatch       : the file belongs to a namespace that appears in keywords
 */
export class SymbolExplanationProvider implements IExplanationProvider {

    readonly providerId = 'SymbolExplanationProvider';
    readonly category   = ExplanationCategory.Symbol;

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const reasons: ExplanationReason[] = [];
        const file    = candidate.candidate.file;

        // Resolve symbols from the context package
        const ctxFile = context.contextPackage.sections
            .flatMap(s => s.files)
            .find(f => f.relativePath === file.relativePath);
        const ctxSymbols: string[] = ctxFile?.symbols ?? [];

        // Build a set of all symbol names visible in the current context package
        const contextSymbolNames = new Set<string>();
        for (const section of context.contextPackage.sections) {
            for (const cf of section.files) {
                for (const sym of cf.symbols) {
                    contextSymbolNames.add(sym.toLowerCase());
                }
            }
        }

        // Check if this file's symbols implement known interfaces
        for (const sym of ctxSymbols.slice(0, 5)) {
            const symLower = sym.toLowerCase();
            // Heuristic: symbols starting with 'I' followed by uppercase = interface contract
            if (sym.startsWith('I') && sym.length > 2 && /[A-Z]/.test(sym[1])) {
                reasons.push({
                    category:   ExplanationCategory.Symbol,
                    reasonType: ExplanationReasonType.InterfaceMatch,
                    reason:     `Interface: ${sym}`,
                    confidence: 88,
                    evidence:   `${file.fileName} defines ${sym}`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.Symbol] + 8,
                });
                if (reasons.length >= 2) { break; }
                continue;
            }
            // Class-like symbol referenced in other context files
            if (/^[A-Z]/.test(sym) && contextSymbolNames.has(symLower) &&
                !reasons.some(r => r.evidence.includes(sym))) {
                reasons.push({
                    category:   ExplanationCategory.Symbol,
                    reasonType: ExplanationReasonType.ImplementationMatch,
                    reason:     `Referenced symbol ${sym}`,
                    confidence: 80,
                    evidence:   `${sym} referenced in context`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.Symbol],
                });
                if (reasons.length >= 3) { break; }
            }
        }

        // Keyword-matching against context symbols
        const ia = context.intentAnalysis;
        if (ia && reasons.length < 3) {
            for (const kw of ia.keywords.slice(0, 10)) {
                const term = kw.canonical.toLowerCase();
                const matchedSym = ctxSymbols.find((s: string) => s.toLowerCase().includes(term));
                if (matchedSym && !reasons.some(r => r.evidence.includes(matchedSym))) {
                    reasons.push({
                        category:   ExplanationCategory.Symbol,
                        reasonType: ExplanationReasonType.KeywordMatch,
                        reason:     `Contains symbol "${matchedSym}"`,
                        confidence: 78,
                        evidence:   `Symbol ${matchedSym} matches keyword "${term}"`,
                        weight:     CATEGORY_WEIGHT[ExplanationCategory.Symbol] - 2,
                    });
                    break;
                }
            }
        }

        return reasons.slice(0, 4);
    }
}
