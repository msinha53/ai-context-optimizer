/**
 * Categories used to classify individual relevance scorers.
 *
 * Each scorer declares one category.  The RelevanceEngine groups scorers
 * by category, averages their raw scores within each group, then applies
 * the corresponding weight from RelevanceWeights.
 *
 * Adding a new scorer with an existing category requires zero engine changes.
 * Adding a new category requires only adding a member here and a weight entry.
 */
export enum ScoringCategory {
    Intent        = 'Intent',
    Domain        = 'Domain',
    Technology    = 'Technology',
    Folder        = 'Folder',
    Keyword       = 'Keyword',
    Dependency    = 'Dependency',
    Symbol        = 'Symbol',
    FileName      = 'FileName',
    Configuration = 'Configuration',
    Recency       = 'Recency',
    /** Use for custom / experimental scorers added outside of the core framework. */
    Custom        = 'Custom',
}
