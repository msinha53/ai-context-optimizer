import { IPipelineStageValidator }    from '../../../interfaces/pipeline/IPipelineStageValidator';
import { PipelineStage }             from '../../../models/pipeline/PipelineStage';
import { PipelineStageResult }       from '../../../models/pipeline/PipelineStageResult';
import { PipelineIssue }             from '../../../models/pipeline/PipelineIssue';
import { PipelineValidationRequest } from '../../../models/pipeline/PipelineValidationRequest';

/**
 * Validates the Relevance Ranking phase (Phase 3).
 *
 * Quality gates:
 * - WARN : no candidates were ranked
 * - WARN : all ranked candidates have finalScore < 20
 * - WARN : maximum ranked score below 40
 * - INFO : top score and ranked count
 */
export class RelevanceStageValidator implements IPipelineStageValidator {

    readonly stage   = PipelineStage.RelevanceRanking;
    readonly version = '3.3.5';

    validate(request: PipelineValidationRequest): PipelineStageResult {
        const executionMs = request.phaseTimings[PipelineStage.RelevanceRanking] ?? 0;
        const issues: PipelineIssue[] = [];
        const notes:  string[] = [];
        const { candidates, rankedCandidates } = request;

        if (rankedCandidates.length === 0) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'RANKING_EMPTY',
                message:  'No candidates were ranked.',
                detail:   'Check that the relevance engine received valid candidates.',
            });
            return {
                stage: this.stage, status: 'warning', executionMs,
                inputCount: candidates.length, outputCount: 0,
                issues, cacheUsed: false, version: this.version, notes,
            };
        }

        const scores = rankedCandidates.map(r => r.finalScore);
        const maxScore = Math.max(...scores);
        const allLow = scores.every(s => s < 20);

        if (allLow) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'RANKING_ALL_SCORES_LOW',
                message:  'All relevance scores are very low (< 20).',
                detail:   'The prompt may not match the workspace content well. Try adding more specific keywords.',
            });
        } else if (maxScore < 40) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'RANKING_MAX_SCORE_LOW',
                message:  `Maximum relevance score is ${maxScore.toFixed(1)} (threshold: 40).`,
                detail:   'Consider broadening the prompt or ensuring relevant files are indexed.',
            });
        }

        notes.push(`Ranked: ${rankedCandidates.length}, Max score: ${maxScore.toFixed(1)}`);

        const status = issues.some(i => i.severity === 'warning') ? 'warning' : 'completed';

        return {
            stage: this.stage, status, executionMs,
            inputCount: candidates.length, outputCount: rankedCandidates.length,
            issues, cacheUsed: false, version: this.version, notes,
        };
    }
}
