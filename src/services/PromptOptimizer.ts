import { IPromptOptimizer, PromptOptimizationResult } from '../models/IPromptOptimizer';

/**
 * A rule-based prompt optimizer that trims common noise patterns.
 * Replace with an AI-powered implementation via IPromptOptimizer in a
 * future sprint without changing any call-site code.
 */
export class RuleBasedPromptOptimizer implements IPromptOptimizer {
    private static readonly RULES: Array<{ name: string; pattern: RegExp; replacement: string }> = [
        { name: 'Normalize whitespace',   pattern: /\s+/g,                        replacement: ' '  },
        { name: 'Remove filler phrases',  pattern: /\b(please|kindly|just)\b/gi,  replacement: ''   },
        { name: 'Collapse blank lines',   pattern: /(\r?\n){3,}/g,                replacement: '\n\n' },
    ];

    optimize(text: string): PromptOptimizationResult {
        const appliedRules: string[] = [];
        let current = text;

        for (const rule of RuleBasedPromptOptimizer.RULES) {
            const next = current.replace(rule.pattern, rule.replacement).trim();
            if (next !== current) {
                appliedRules.push(rule.name);
                current = next;
            }
        }

        return { optimizedText: current, appliedRules };
    }
}
