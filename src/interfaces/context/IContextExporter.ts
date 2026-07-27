import { ContextPackage } from '../../models/context/ContextPackage';

/**
 * Strategy interface for serialising a ContextPackage into a specific format.
 *
 * New formats (HTML, PDF, XML, …) are added by implementing this interface
 * and registering an instance with ContextAssemblyService at construction.
 * The ContextAssemblyService never needs to change for new formats (OCP).
 */
export interface IContextExporter {
    /**
     * A stable, case-sensitive format identifier.
     * Examples: 'markdown', 'json', 'html', 'xml'.
     */
    readonly format: string;

    /**
     * Serialises the package into a string representation.
     * Must be a pure function — same input always produces same output.
     *
     * @param pkg - The fully assembled context package.
     * @returns A non-null string in the target format.
     */
    export(pkg: ContextPackage): string;
}
