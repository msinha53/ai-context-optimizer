/**
 * Broad grouping used to classify explanation reasons.
 *
 * Maps to the explanation priority order defined in the sprint spec:
 *   1 Intent  2 Technology  3 Operation  4 Keyword
 *   5 Dependency  6 Symbol  7 FileName  8 Configuration
 */
export enum ExplanationCategory {
    Intent        = 'Intent',
    Technology    = 'Technology',
    Operation     = 'Operation',
    Keyword       = 'Keyword',
    Dependency    = 'Dependency',
    Symbol        = 'Symbol',
    FileName      = 'FileName',
    Configuration = 'Configuration',
    EntityMatch   = 'EntityMatch',
}

/**
 * Canonical sort weight per category (higher = more important).
 * Providers use this to initialise the weight on each ExplanationReason.
 */
export const CATEGORY_WEIGHT: Record<ExplanationCategory, number> = {
    [ExplanationCategory.Intent]:        80,
    [ExplanationCategory.Technology]:    70,
    [ExplanationCategory.Operation]:     60,
    [ExplanationCategory.Keyword]:       50,
    [ExplanationCategory.Dependency]:    40,
    [ExplanationCategory.Symbol]:        30,
    [ExplanationCategory.FileName]:      20,
    [ExplanationCategory.Configuration]: 10,
    [ExplanationCategory.EntityMatch]:   95,
};
