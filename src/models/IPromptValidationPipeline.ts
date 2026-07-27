import { SensitiveMatch }   from './SensitiveMatch';
import { ValidationReport } from './ValidationReport';

export interface IPromptValidationPipeline {
    /**
     * Execute all validation steps and return the complete report.
     *
     * @param preScan  Pre-scanned sensitive matches from the command's pre-check.
     *                 Pass `[]` to skip scanning. Omit to let the pipeline scan.
     */
    run(
        prompt:       string,
        applyMasking: boolean,
        preScan?:     SensitiveMatch[],
    ): Promise<ValidationReport>;
}
