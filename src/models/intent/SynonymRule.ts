/**
 * Maps a set of synonyms to their canonical representative term.
 *
 * Example:
 *   canonical: "fix"
 *   synonyms:  ["repair", "resolve", "correct", "patch"]
 *
 * During analysis every occurrence of a synonym term is treated as
 * equivalent to the canonical term for rule-matching purposes.
 */
export interface SynonymRule {
    /** The primary term that synonyms are normalised to. */
    readonly canonical: string;
    /** Alternative terms that map to the canonical term (all lowercase). */
    readonly synonyms:  string[];
}
