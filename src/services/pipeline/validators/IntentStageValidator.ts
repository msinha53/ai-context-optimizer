import { IPipelineStageValidator }      from '../../../interfaces/pipeline/IPipelineStageValidator';
import { PipelineStage }               from '../../../models/pipeline/PipelineStage';
import { PipelineStageResult }         from '../../../models/pipeline/PipelineStageResult';
import { PipelineIssue }               from '../../../models/pipeline/PipelineIssue';
import { PipelineValidationRequest }   from '../../../models/pipeline/PipelineValidationRequest';
import { IntentType }                  from '../../../models/intent/IntentType';

/**
 * Validates the Intent Analysis phase (Phase 0).
 *
 * Quality gates:
 * - ERROR : phase produced no output (intentAnalysis is null)
 * - WARN  : primary intent is Unknown
 * - WARN  : confidence below 50%
 * - WARN  : no keywords extracted
 * - INFO  : no technologies detected
 */
export class IntentStageValidator implements IPipelineStageValidator {

    readonly stage   = PipelineStage.IntentAnalysis;
    readonly version = '3.3.5';

    validate(request: PipelineValidationRequest): PipelineStageResult {
        const executionMs = request.phaseTimings[PipelineStage.IntentAnalysis] ?? 0;
        const issues: PipelineIssue[] = [];
        const notes:  string[] = [];
        const ia = request.intentAnalysis;

        if (!ia) {
            issues.push({
                stage:    this.stage,
                severity: 'error',
                code:     'INTENT_NULL',
                message:  'Intent analysis produced no output.',
                detail:   'Phase 0 may have encountered an internal error.',
            });
            return {
                stage: this.stage, status: 'failed', executionMs,
                inputCount: 1, outputCount: 0, issues,
                cacheUsed: false, version: this.version, notes,
            };
        }

        if (ia.primaryIntent === IntentType.Unknown) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'INTENT_UNKNOWN',
                message:  'Primary intent is Unknown — prompt may be unclear or too short.',
                detail:   `Confidence: ${ia.confidence}%. Try rephrasing with specific verbs (fix, create, update).`,
            });
        }

        if (ia.confidence < 50) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'INTENT_LOW_CONFIDENCE',
                message:  `Intent confidence is low (${ia.confidence}%).`,
                detail:   'Add more context to the prompt to improve intent detection.',
            });
        }

        if (ia.keywords.length === 0) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'INTENT_NO_KEYWORDS',
                message:  'No keywords were extracted from the prompt.',
            });
        }

        if (ia.technologies.length === 0) {
            issues.push({
                stage:    this.stage,
                severity: 'info',
                code:     'INTENT_NO_TECHNOLOGIES',
                message:  'No technologies detected in prompt.',
            });
        }

        notes.push(`Primary intent: ${ia.primaryIntent} (${ia.confidence}%)`);
        notes.push(`Keywords: ${ia.keywords.length}, Technologies: ${ia.technologies.length}`);

        const status = issues.some(i => i.severity === 'error') ? 'failed' :
                       issues.some(i => i.severity === 'warning') ? 'warning' : 'completed';

        return {
            stage: this.stage, status, executionMs,
            inputCount: 1, outputCount: ia.keywords.length,
            issues, cacheUsed: false, version: this.version, notes,
        };
    }
}
