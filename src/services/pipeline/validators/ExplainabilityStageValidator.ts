import { IPipelineStageValidator }    from '../../../interfaces/pipeline/IPipelineStageValidator';
import { PipelineStage }             from '../../../models/pipeline/PipelineStage';
import { PipelineStageResult }       from '../../../models/pipeline/PipelineStageResult';
import { PipelineIssue }             from '../../../models/pipeline/PipelineIssue';
import { PipelineValidationRequest } from '../../../models/pipeline/PipelineValidationRequest';

/**
 * Validates the Explainability phase (Phase 5).
 *
 * Quality gates:
 * - WARN : explainability result not available
 * - WARN : zero files were explained
 * - INFO : cache hit status
 */
export class ExplainabilityStageValidator implements IPipelineStageValidator {

    readonly stage   = PipelineStage.Explainability;
    readonly version = '3.3.5';

    validate(request: PipelineValidationRequest): PipelineStageResult {
        const executionMs   = request.phaseTimings[PipelineStage.Explainability] ?? 0;
        const issues: PipelineIssue[] = [];
        const notes:  string[] = [];
        const { rankedCandidates, explanationResult } = request;

        if (!explanationResult) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'EXPLAIN_NULL',
                message:  'Explainability results are not available.',
                detail:   'The explainability service may not be configured or may have failed.',
            });
            return {
                stage: this.stage, status: 'warning', executionMs,
                inputCount: rankedCandidates.length, outputCount: 0,
                issues, cacheUsed: false, version: this.version, notes,
            };
        }

        const { filesExplained, cacheHit } = explanationResult.statistics;

        if (filesExplained === 0) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'EXPLAIN_NO_FILES',
                message:  'No files were explained by the explainability engine.',
                detail:   'Ensure ranked candidates are passed correctly to the explainability service.',
            });
        }

        if (cacheHit) {
            issues.push({
                stage:    this.stage,
                severity: 'info',
                code:     'EXPLAIN_CACHE_HIT',
                message:  'Explainability results were served from cache.',
            });
        }

        notes.push(`Files explained: ${filesExplained}, Cache hit: ${cacheHit}`);

        const status = issues.some(i => i.severity === 'warning') ? 'warning' : 'completed';

        return {
            stage: this.stage, status, executionMs,
            inputCount: rankedCandidates.length, outputCount: filesExplained,
            issues, cacheUsed: cacheHit, version: this.version, notes,
        };
    }
}
