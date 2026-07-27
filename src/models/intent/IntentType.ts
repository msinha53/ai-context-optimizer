/**
 * High-level classification of what the user intends to do.
 *
 * Values are stable string literals so they can be safely
 * serialised to the dashboard and persisted in state.
 */
export enum IntentType {
    Unknown             = 'Unknown',
    BugFix              = 'BugFix',
    FeatureDevelopment  = 'FeatureDevelopment',
    Refactoring         = 'Refactoring',
    Performance         = 'Performance',
    CodeNavigation      = 'CodeNavigation',
    Learning            = 'Learning',
    Configuration       = 'Configuration',
    Testing             = 'Testing',
    Documentation       = 'Documentation',
    Security            = 'Security',
    Deployment          = 'Deployment',
    CodeReview          = 'CodeReview',
    Architecture        = 'Architecture',
}
