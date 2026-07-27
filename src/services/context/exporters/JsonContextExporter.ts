import { IContextExporter } from '../../../interfaces/context/IContextExporter';
import { ContextPackage }   from '../../../models/context/ContextPackage';

/**
 * Serialises a ContextPackage as a pretty-printed JSON string.
 *
 * The full ContextPackage graph is serialised verbatim — this is the
 * canonical machine-readable format intended for downstream tooling,
 * automated testing, and future UI features.
 */
export class JsonContextExporter implements IContextExporter {

    readonly format = 'json';

    export(pkg: ContextPackage): string {
        return JSON.stringify(pkg, null, 2);
    }
}
