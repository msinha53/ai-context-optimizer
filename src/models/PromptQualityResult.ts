import { PromptIssue } from './PromptIssue';
import { PromptSuggestion } from './PromptSuggestion';

export type ComplexityLevel = 'low' | 'medium' | 'high';

/** A single criterion contribution to the overall quality score. */
export interface ScoreBreakdownItem {
    /** Short label for the criterion (e.g. "Prompt Length"). */
    criterion: string;
    /** Point impact: negative = deduction, zero = neutral acknowledgment. */
    points:    number;
    /** Human-readable explanation of why this score was applied. */
    reason:    string;
}

export interface PromptQualityResult {
    /** Overall quality score 0–100. Equals 100 + sum(scoreBreakdown[i].points). */
    score:                    number;
    /** Ordered list of criteria that affected the score, for explainability. */
    scoreBreakdown:           ScoreBreakdownItem[];
    issues:                   PromptIssue[];
    suggestions:              PromptSuggestion[];
    strengths:                string[];
    complexity:               ComplexityLevel;
    /** Estimated AI comprehension percentage 0–100. */
    estimatedAiUnderstanding: number;
}
