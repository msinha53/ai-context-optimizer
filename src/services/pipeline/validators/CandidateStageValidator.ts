import { IPipelineStageValidator }    from '../../../interfaces/pipeline/IPipelineStageValidator';
import { PipelineStage }             from '../../../models/pipeline/PipelineStage';
import { PipelineStageResult }       from '../../../models/pipeline/PipelineStageResult';
import { PipelineIssue }             from '../../../models/pipeline/PipelineIssue';
import { PipelineValidationRequest } from '../../../models/pipeline/PipelineValidationRequest';

/**
 * Validates the Candidate Generation phase (Phase 2).
 *
 * Quality gates:
 * - ERROR : no candidates generated
 * - WARN  : fewer than 5 candidates
 * - INFO  : candidate count summary
 */
export class CandidateStageValidator implements IPipelineStageValidator {

    readonly stage   = PipelineStage.CandidateGeneration;
    readonly version = '3.3.5';

    validate(request: PipelineValidationRequest): PipelineStageResult {
        const executionMs = request.phaseTimings[PipelineStage.CandidateGeneration] ?? 0;
        const issues: PipelineIssue[] = [];
        const notes:  string[] = [];
        const { candidates } = request;

        if (candidates.length === 0) {
            issues.push({
                stage:    this.stage,
                severity: 'error',
                code:     'CANDIDATES_EMPTY',
                message:  'No candidates were generated.',
                detail:   'The workspace may not be indexed, or there are no matching files.',
            });
        } else if (candidates.length < 5) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'CANDIDATES_FEW',
                message:  `Only ${candidates.length} candidate(s) generated — results may be incomplete.`,
                detail:   'Index more workspace files or broaden the prompt scope.',
            });
        }

        notes.push(`Candidates generated: ${candidates.length}`);

        const status = issues.some(i => i.severity === 'error') ? 'failed' :
                       issues.some(i => i.severity === 'warning') ? 'warning' : 'completed';

        return {
            stage: this.stage, status, executionMs,
            inputCount: 1, outputCount: candidates.length,
            issues, cacheUsed: false, version: this.version, notes,
        };
    }
}
