import { IIntentAnalysisService }  from '../../interfaces/intent/IIntentAnalysisService';
import { IRelevanceScorerService } from '../../models/IRelevanceScorerService';
import { ILogger }                 from '../../models/ILogger';
import { IntentRequest }           from '../../models/intent/IntentRequest';
import { IntentAnalysis }          from '../../models/intent/IntentAnalysis';
import { IntentType }              from '../../models/intent/IntentType';
import { IntentRuleEngine }        from './IntentRuleEngine';

/**
 * Entry-point service for intent analysis.
 *
 * Coordinates:
 *  1. Base tokenisation via IRelevanceScorerService.extractKeywords()
 *     (reuses the existing keyword extraction service — no duplicated logic).
 *  2. Rule-based intent evaluation via IntentRuleEngine.
 *
 * Never throws — returns a low-confidence "Unknown" analysis on any error.
 */
export class IntentAnalysisService implements IIntentAnalysisService {

    constructor(
        private readonly _keywordExtractor: IRelevanceScorerService,
        private readonly _ruleEngine:       IntentRuleEngine,
        private readonly _logger:           ILogger,
    ) {}

    // ── IIntentAnalysisService ────────────────────────────────────────────────

    analyze(request: IntentRequest): IntentAnalysis {
        const prompt      = request.prompt?.trim() ?? '';
        const maxKeywords = request.maxKeywords ?? 20;
        const maxEntities = request.maxEntities ?? 10;

        if (!prompt) {
            this._logger.warn('[IntentAnalysisService] Empty prompt received — returning Unknown analysis.');
            return this.emptyAnalysis(prompt);
        }

        try {
            // Step 1: Base tokenisation (reuses existing service — no duplicated logic)
            const rawTokens = this._keywordExtractor.extractKeywords(prompt);

            // Step 2: Rule-based evaluation
            return this._ruleEngine.evaluate(prompt, rawTokens, maxKeywords, maxEntities);

        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this._logger.error(`[IntentAnalysisService] Analysis failed: ${msg}`);
            return this.emptyAnalysis(prompt);
        }
    }

    // ── Private ───────────────────────────────────────────────────────────────

    /** Returns a valid zero-confidence analysis for error / empty-prompt cases. */
    private emptyAnalysis(prompt: string): IntentAnalysis {
        return {
            primaryIntent:    IntentType.Unknown,
            secondaryIntents: [],
            technologies:     [],
            operations:       [],
            keywords:         [],
            entities:         [],
            confidence:       0,
            matchedRules:     [],
            matchedAction:    '',
            matchedDomain:    '',
            primaryReason:    'Intent analysis could not be performed.',
            warnings:         ['Intent analysis could not be performed.'],
            recommendations:  ['Ensure the workspace index is built before running the AI pipeline.'],
            statistics: {
                analysisMs:        0,
                tokensAnalyzed:    0,
                rulesEvaluated:    0,
                matchedRules:      0,
                synonymsExpanded:  0,
                stopWordsFiltered: 0,
                entitiesExtracted: 0,
            },
            analysedAt: new Date().toISOString(),
        };
    }
}
