/**
 * A dependency relationship produced by DependencyGenerator.
 *
 * Sourced from ContextFile.dependsOn and IDependencyQueryService —
 * never from direct filesystem traversal.
 */
export interface SmartContextDependency {
    /** Node ID in the dependency graph. */
    readonly nodeId:       string;
    /** Human-readable label (class name, module name, etc.). */
    readonly label:        string;
    readonly relativePath: string;
    /** Node type: 'interface' | 'class' | 'service' | 'module' | 'configuration' | 'other'. */
    readonly type:         string;
    /** Direction relative to the owning file. */
    readonly direction:    'imports' | 'imported-by';
}
