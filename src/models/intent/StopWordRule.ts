/**
 * Holds the list of words that are stripped from the prompt before
 * any rule matching takes place.
 *
 * Stop words should be all lowercase; matching is case-insensitive.
 */
export interface StopWordRule {
    /** Words that carry no intent signal and are discarded. */
    readonly words: string[];
}
