/**
 * Identifies the scope of the user's target — inferred automatically from
 * the intent analysis and entity detection results.
 *
 * Values are stable string literals so they can be safely serialised to the
 * dashboard, persisted in state, and compared across pipeline runs.
 */
export enum TargetScope {
    /** Exactly one file was explicitly named or matched. */
    SingleFile      = 'SingleFile',
    /** Exactly one class, interface, or concrete type was identified. */
    SingleClass     = 'SingleClass',
    /** A namespace or folder-level grouping was identified. */
    Module          = 'Module',
    /** Multiple distinct components / services were identified. */
    MultiComponent  = 'MultiComponent',
    /** No specific entity detected — task applies to the entire workspace. */
    Workspace       = 'Workspace',
}
