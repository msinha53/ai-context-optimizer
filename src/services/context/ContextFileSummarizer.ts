import { WorkspaceFileSummary }   from '../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary } from '../../models/query/WorkspaceSymbolSummary';
import { ContextFileSummary }     from '../../models/context/ContextFile';

/** Symbol kinds that map to "classes" in a ContextFileSummary. */
const CLASS_KINDS  = new Set(['class', 'interface', 'struct', 'enum', 'type']);
/** Symbol kinds that map to "methods" in a ContextFileSummary. */
const METHOD_KINDS = new Set(['method', 'function', 'arrowFunction', 'constructor']);

const MAX_CLASS_NAMES  = 10;
const MAX_METHOD_NAMES = 10;

/**
 * Builds a compact ContextFileSummary from workspace index metadata.
 *
 * Used when a file is too large to include in full and `preferSummaries`
 * is enabled.  No filesystem access is performed — all data comes from
 * the semantic index.
 */
export class ContextFileSummarizer {

    summarize(
        file: WorkspaceFileSummary,
        symbols: WorkspaceSymbolSummary[],
        dependencyCount: number,
    ): ContextFileSummary {
        const classes = symbols
            .filter(s => CLASS_KINDS.has(s.kind))
            .map(s => s.name)
            .slice(0, MAX_CLASS_NAMES);

        const methods = symbols
            .filter(s => METHOD_KINDS.has(s.kind))
            .map(s => s.name)
            .slice(0, MAX_METHOD_NAMES);

        const purpose = this.inferPurpose(file.fileName, classes, methods);

        return { fileName: file.fileName, classes, methods, purpose, dependencyCount };
    }

    private inferPurpose(fileName: string, classes: string[], methods: string[]): string {
        const stem = fileName.replace(/\.[^.]+$/, '');
        if (classes.length > 0) {
            return `Defines: ${classes.slice(0, 3).join(', ')}`;
        }
        if (methods.length > 0) {
            return `Provides: ${methods.slice(0, 3).join(', ')}`;
        }
        return `File: ${stem}`;
    }
}
