/**
 * Input to IIntentAnalysisService.analyze().
 */
export interface IntentRequest {
    /** The raw user prompt to analyse. */
    readonly prompt:         string;
    /** Maximum number of keywords to include in the result. Default: 20. */
    readonly maxKeywords?:   number;
    /** Maximum number of entities to extract. Default: 10. */
    readonly maxEntities?:   number;
}

/**
 * Creates a request with sensible defaults applied.
 *
 * @param prompt - The raw user prompt.
 */
export function defaultIntentRequest(prompt: string): IntentRequest {
    return { prompt, maxKeywords: 20, maxEntities: 10 };
}
