/**
 * Per-section file counts and other detailed statistics for a context package.
 */
export interface ContextAssemblyStatistics {
    readonly primaryFilesCount:         number;
    readonly dependencyFilesCount:      number;
    readonly interfaceFilesCount:       number;
    readonly implementationFilesCount:  number;
    readonly configurationFilesCount:   number;
    readonly modelFilesCount:           number;
    readonly supportingFilesCount:      number;
    /** Number of files replaced with a summary due to token size. */
    readonly summarizedFilesCount:      number;
    /** Number of candidate paths that were skipped because they were already included. */
    readonly duplicatesSkipped:         number;
    /**
     * Relative path of the first file that could not be added due to the
     * token budget being exhausted.  Null when the budget was not reached.
     */
    readonly budgetExhaustedAt:         string | null;
}
