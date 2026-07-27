/**
 * A public, protected, or important async method extracted from a context file.
 *
 * Populated by MethodGenerator from ContextFileSummary.methods or symbol heuristics.
 * Stored separately from section content for typed access by downstream consumers.
 */
export interface SmartContextMethod {
    /** Method or function name. */
    readonly name:        string;
    readonly visibility:  'public' | 'protected' | 'private' | 'unknown';
    readonly isAsync:     boolean;
    /** True for C# / Kotlin extension methods. */
    readonly isExtension: boolean;
    /** Return type as a string (empty if not determinable). */
    readonly returnType:  string;
    /** Parameter names/types as a string array. */
    readonly parameters:  string[];
    /** Heuristic one-liner derived from method name (not from source code). */
    readonly purpose:     string;
}
