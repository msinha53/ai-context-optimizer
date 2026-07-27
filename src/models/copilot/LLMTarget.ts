/**
 * Identifies the target LLM for the generated prompt.
 *
 * Only GitHub Copilot is fully implemented in the initial release.
 * Other values are placeholder-ready — add a formatter and exporter
 * to unlock them with ZERO changes to CopilotIntegrationService (OCP).
 */
export enum LLMTarget {
    /** GitHub Copilot Chat / Inline / Panel. Fully implemented. */
    GitHubCopilot = 'GitHubCopilot',
    /** OpenAI ChatGPT (placeholder — formatter not yet implemented). */
    ChatGPT       = 'ChatGPT',
    /** Anthropic Claude (placeholder — formatter not yet implemented). */
    Claude        = 'Claude',
    /** Google Gemini (placeholder — formatter not yet implemented). */
    Gemini        = 'Gemini',
    /** User-defined custom target. */
    Custom        = 'Custom',
}
