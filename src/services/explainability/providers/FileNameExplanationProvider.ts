import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';

/**
 * Emits FileNameMatch reasons when intent keywords appear in the file's name.
 *
 * File-name matching is a strong, low-noise signal — the developer explicitly
 * named the file to reflect its purpose.
 */
export class FileNameExplanationProvider implements IExplanationProvider {

    readonly providerId = 'FileNameExplanationProvider';
    readonly category   = ExplanationCategory.FileName;

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const ia = context.intentAnalysis;
        if (!ia || ia.keywords.length === 0) { return []; }

        const file       = candidate.candidate.file;
        const nameLower  = file.fileName.toLowerCase().replace(/\.[^.]+$/, ''); // strip extension
        const reasons: ExplanationReason[] = [];
        const emitted    = new Set<string>();

        for (const kw of ia.keywords) {
            const term = kw.canonical.toLowerCase();
            if (term.length < 3 || emitted.has(term)) { continue; }

            if (nameLower.includes(term)) {
                emitted.add(term);
                reasons.push({
                    category:   ExplanationCategory.FileName,
                    reasonType: ExplanationReasonType.FileNameMatch,
                    reason:     `File name matches "${term}"`,
                    confidence: 88,
                    evidence:   `File name "${file.fileName}" contains "${term}"`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.FileName] + 5,
                });
            }
        }

        return reasons;
    }
}
