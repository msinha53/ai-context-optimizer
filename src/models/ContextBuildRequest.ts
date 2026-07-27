export interface ContextBuildRequest {
    /** Natural-language prompt describing the developer's task. */
    prompt: string;
    /** Maximum number of files to include in the context set. Default: 20. */
    maxFiles: number;
    /** Token budget across all selected files. Default: 100 000. */
    maxTotalTokens: number;
    /**
     * When true, files that are imported by / import the highest-scoring files
     * are also included (depth 1). Default: true.
     */
    includeTransitiveDeps: boolean;
}

export function defaultContextBuildRequest(prompt: string): ContextBuildRequest {
    return {
        prompt,
        maxFiles: 20,
        maxTotalTokens: 100_000,
        includeTransitiveDeps: true,
    };
}
