/**
 * Configures which content categories are included in the assembled context.
 *
 * All boolean flags default to conservative values that produce clean,
 * focused packages.  Use `defaultContextAssemblyOptions()` for defaults.
 */
export interface ContextAssemblyOptions {
    /** Include inline comments in file summaries. Default: true. */
    readonly includeComments:        boolean;
    /** Include import / using / require declarations. Default: true. */
    readonly includeImports:         boolean;
    /** Include private / internal members in summaries. Default: false. */
    readonly includePrivateMembers:  boolean;
    /** Include test files (*.spec, *.test, __tests__). Default: false. */
    readonly includeTests:           boolean;
    /** Include files identified as auto-generated. Default: false. */
    readonly includeGeneratedCode:   boolean;
    /**
     * When true, files whose `estimatedTokenCount` exceeds
     * `oversizedFileThreshold` are represented as a summary object instead of
     * being included in full.  Default: true.
     */
    readonly preferSummaries:        boolean;
    /**
     * Token threshold above which a file is considered "oversized" and
     * replaced with a summary when `preferSummaries` is true.
     * Default: 2 000.
     */
    readonly oversizedFileThreshold: number;
    /** Maximum number of files in the context package. Default: 30. */
    readonly maxFiles:               number;
    /**
     * Maximum number of candidates to evaluate from the ranked input.
     * Limits scoring work when the workspace is very large. Default: 200.
     */
    readonly maxCandidatesToEvaluate: number;
}

export function defaultContextAssemblyOptions(): ContextAssemblyOptions {
    return {
        includeComments:          true,
        includeImports:           true,
        includePrivateMembers:    false,
        includeTests:             false,
        includeGeneratedCode:     false,
        preferSummaries:          true,
        oversizedFileThreshold:   2_000,
        maxFiles:                 30,
        maxCandidatesToEvaluate:  200,
    };
}
