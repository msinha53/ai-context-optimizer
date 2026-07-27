import { LLMTarget } from './LLMTarget';

/**
 * Describes a specific LLM target's capabilities and constraints.
 *
 * Used by ICopilotPromptFormatter and ICopilotExporter to adapt
 * output format and token limits for the target LLM.
 */
export interface CopilotTarget {
    /** Identifies the LLM. */
    readonly id:                  LLMTarget;
    /** Human-readable name for UI display. */
    readonly displayName:         string;
    /** Maximum context tokens the target LLM supports. */
    readonly maxContextTokens:    number;
    /** Whether the target renders markdown. */
    readonly supportsMarkdown:    boolean;
    /** Expected instruction format (e.g. 'system-user', 'inline-comment'). */
    readonly instructionFormat:   string;
}

/** Pre-defined capability profiles for all supported LLM targets. */
export const COPILOT_TARGET_PROFILES: Record<LLMTarget, CopilotTarget> = {
    [LLMTarget.GitHubCopilot]: {
        id:                LLMTarget.GitHubCopilot,
        displayName:       'GitHub Copilot',
        maxContextTokens:  64000,
        supportsMarkdown:  true,
        instructionFormat: 'inline-comment',
    },
    [LLMTarget.ChatGPT]: {
        id:                LLMTarget.ChatGPT,
        displayName:       'ChatGPT',
        maxContextTokens:  128000,
        supportsMarkdown:  true,
        instructionFormat: 'system-user',
    },
    [LLMTarget.Claude]: {
        id:                LLMTarget.Claude,
        displayName:       'Claude',
        maxContextTokens:  200000,
        supportsMarkdown:  true,
        instructionFormat: 'system-user',
    },
    [LLMTarget.Gemini]: {
        id:                LLMTarget.Gemini,
        displayName:       'Gemini',
        maxContextTokens:  128000,
        supportsMarkdown:  true,
        instructionFormat: 'system-user',
    },
    [LLMTarget.Custom]: {
        id:                LLMTarget.Custom,
        displayName:       'Custom LLM',
        maxContextTokens:  32000,
        supportsMarkdown:  false,
        instructionFormat: 'inline-comment',
    },
};
