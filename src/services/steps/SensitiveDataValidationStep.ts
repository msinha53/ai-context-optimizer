import { IValidationStep, ValidationContext } from '../../models/IValidationStep';
import { ISensitiveDataScannerService }       from '../../models/ISensitiveDataScannerService';

/**
 * Step 1 — Scans the prompt for sensitive data and optionally masks it.
 * Respects pre-scanned matches provided by the caller to avoid double-scanning.
 */
export class SensitiveDataValidationStep implements IValidationStep {
    readonly name = 'SensitiveDataScan';

    constructor(private readonly scanner: ISensitiveDataScannerService) {}

    async execute(context: ValidationContext): Promise<void> {
        // Use pre-scanned results when provided (avoids redundant scanning)
        context.sensitiveMatches =
            context.preScan !== undefined
                ? context.preScan
                : this.scanner.scan(context.originalPrompt);

        if (context.applyMasking && context.sensitiveMatches.length > 0) {
            context.processedPrompt = this.scanner.mask(
                context.originalPrompt,
                context.sensitiveMatches,
            );
            context.wasMasked = true;
        } else {
            context.processedPrompt = context.originalPrompt;
            context.wasMasked       = false;
        }
    }
}
