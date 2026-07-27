export type IssueSeverity = 'error' | 'warning' | 'info';

export interface PromptIssue {
    /** Short machine-readable code used for deduplication and filtering. */
    code:     string;
    severity: IssueSeverity;
    message:  string;
    detail:   string;
}
