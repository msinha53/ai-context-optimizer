import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';
import { IntentType }                                      from '../../../models/intent/IntentType';

/**
 * Emits an IntentMatch reason when the prompt has a known primary intent.
 *
 * Every file in the context package is relevant to the same intent;
 * this provider makes that relationship explicit.
 */
export class IntentExplanationProvider implements IExplanationProvider {

    readonly providerId = 'IntentExplanationProvider';
    readonly category   = ExplanationCategory.Intent;

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const ia = context.intentAnalysis;
        if (!ia || ia.primaryIntent === IntentType.Unknown) {
            return [];
        }

        const reasons: ExplanationReason[] = [];

        // Primary intent reason
        reasons.push({
            category:   ExplanationCategory.Intent,
            reasonType: ExplanationReasonType.IntentMatch,
            reason:     `Intent: ${ia.primaryIntent}`,
            confidence: ia.confidence,
            evidence:   `${ia.primaryIntent} (${ia.confidence}% confidence)`,
            weight:     CATEGORY_WEIGHT[ExplanationCategory.Intent],
        });

        // Secondary intents (up to 2)
        for (const secondary of ia.secondaryIntents.slice(0, 2)) {
            reasons.push({
                category:   ExplanationCategory.Intent,
                reasonType: ExplanationReasonType.IntentMatch,
                reason:     `Secondary intent: ${secondary}`,
                confidence: Math.max(10, ia.confidence - 20),
                evidence:   secondary,
                weight:     CATEGORY_WEIGHT[ExplanationCategory.Intent] - 5,
            });
        }

        return reasons;
    }
}
