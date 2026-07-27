/**
 * Controls the depth, focus, and style of the generated Copilot prompt.
 *
 * New styles require ZERO changes inside CopilotIntegrationService —
 * simply implement ICopilotPromptFormatter and inject it (OCP).
 */
export enum CopilotPromptStyle {
    /** Balanced mix of context and instructions. Default for most tasks. */
    Balanced           = 'Balanced',
    /** Compact prompt — minimal context, maximum signal-to-noise. */
    Minimal            = 'Minimal',
    /** Comprehensive prompt with full context, explainability, and smart context. */
    Detailed           = 'Detailed',
    /** Full diagnostic prompt including pipeline validation and timing data. */
    Debug              = 'Debug',
    /** Architecture-focused: emphasises dependencies, patterns, interfaces. */
    ArchitectureReview = 'ArchitectureReview',
    /** Code review format: focuses on quality, style, and correctness. */
    CodeReview         = 'CodeReview',
    /** Bug investigation format: focuses on error paths and affected files. */
    BugFix             = 'BugFix',
}
