import * as path from 'path';
import { FileContent } from '../models/FileContent';
import { DependencyMap, IDependencyAnalyzerService } from '../models/IDependencyAnalyzerService';
import { normalizePath } from '../utils/WorkspaceUtils';

// ── Language-specific import patterns ────────────────────────────────────────

interface LangPattern {
    langs: string[];
    /** Must have at least one capture group for the imported path. */
    regex: RegExp;
    /** Index of the capture group that contains the path (1-based). */
    group: number;
}

const IMPORT_PATTERNS: LangPattern[] = [
    {
        // import ... from './path'  |  export ... from './path'
        // require('./path')  |  import('./path')
        langs: ['typescript', 'javascript'],
        regex: /(?:(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?|(?:require|import)\s*\(\s*)['"]([^'"]+)['"]/g,
        group: 1,
    },
    {
        // from .relative import ...  |  import .relative
        langs: ['python'],
        regex: /^(?:from\s+(\.[\w./]*)\s+import|import\s+(\.[\w./]*))/gm,
        group: 1,
    },
    {
        // import "./relative"  (Go relative imports only)
        langs: ['go'],
        regex: /import\s+(?:\w+\s+)?["'](\.+[^"']+)["']/g,
        group: 1,
    },
];

// Extensions to probe when an import has no file extension
const PROBE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.py', '.go', '.cs', '.java', '.rb'];
const PROBE_INDEX      = ['index.ts', 'index.tsx', 'index.js', 'index.jsx'];

// ── Helpers ───────────────────────────────────────────────────────────────────
// normalizePath imported from WorkspaceUtils

// ── Service ───────────────────────────────────────────────────────────────────

export class DependencyAnalyzerService implements IDependencyAnalyzerService {
    analyze(files: FileContent[]): DependencyMap {
        const dependencies = new Map<string, Set<string>>();
        const dependents   = new Map<string, Set<string>>();

        // Build a fast lookup: normalised absolute path → original absolute path
        const absIndex = new Map<string, string>();
        for (const f of files) {
            const norm = normalizePath(f.absolutePath);
            absIndex.set(norm, f.absolutePath);
            dependencies.set(f.absolutePath, new Set());
            dependents.set(f.absolutePath,   new Set());
        }

        for (const file of files) {
            const patterns = IMPORT_PATTERNS.filter(p => p.langs.includes(file.language));
            if (patterns.length === 0 || !file.content) { continue; }

            for (const { regex, group } of patterns) {
                // Clone regex so exec state is not shared across iterations
                const re = new RegExp(regex.source, regex.flags);
                let m: RegExpExecArray | null;

                while ((m = re.exec(file.content)) !== null) {
                    // Python pattern has two alternative groups
                    const rawImport = m[group] ?? m[group + 1];
                    if (!rawImport || !rawImport.startsWith('.')) { continue; }

                    const resolved = this.resolve(file.absolutePath, rawImport, absIndex);
                    if (resolved && resolved !== file.absolutePath) {
                        dependencies.get(file.absolutePath)!.add(resolved);
                        if (!dependents.has(resolved)) { dependents.set(resolved, new Set()); }
                        dependents.get(resolved)!.add(file.absolutePath);
                    }
                }
            }
        }

        return { dependencies, dependents };
    }

    // ── Path resolution ───────────────────────────────────────────────────────

    private resolve(
        fromAbs: string,
        importedRel: string,
        absIndex: Map<string, string>,
    ): string | null {
        // path.resolve is platform-aware; normalise result for Map lookup
        const base = normalizePath(path.resolve(path.dirname(fromAbs), importedRel));

        // 1. Exact match (import already has extension)
        if (absIndex.has(base)) { return absIndex.get(base)!; }

        // 2. Try appending common source extensions
        for (const ext of PROBE_EXTENSIONS) {
            const candidate = base + ext;
            if (absIndex.has(candidate)) { return absIndex.get(candidate)!; }
        }

        // 3. Treat as directory — try index files
        for (const idx of PROBE_INDEX) {
            const candidate = base + '/' + idx;
            if (absIndex.has(candidate)) { return absIndex.get(candidate)!; }
        }

        return null;
    }
}
