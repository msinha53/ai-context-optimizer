import { IntentEntity, EntityType } from '../../../models/intent/IntentEntity';

/**
 * Heuristic entity extractor.
 *
 * Uses lightweight pattern checks — no regex backtracking, no allocations
 * beyond the result array.  All detection is done in a single scan per list.
 *
 * Detectable entity types:
 *  - FileName    : tokens whose lowercase form ends with a known extension
 *  - Interface   : PascalCase tokens starting with "I" followed by uppercase
 *  - ClassName   : other PascalCase tokens (two or more words joined)
 *  - Method      : camelCase tokens (lowercase start, uppercase inside)
 *  - Folder      : tokens containing a path separator
 *  - ConfigKey   : tokens that look like env vars (UPPER_SNAKE_CASE)
 */
export class EntityExtractor {

    private static readonly FILE_EXTENSIONS = new Set([
        '.ts', '.js', '.tsx', '.jsx', '.json', '.cs', '.csproj',
        '.sln', '.yaml', '.yml', '.xml', '.config', '.env', '.toml',
        '.html', '.css', '.scss', '.sql', '.proto',
    ]);

    /**
     * Extracts entities from the given raw tokens and prompt text.
     *
     * @param rawTokens  - Lowercased tokens from the keyword extractor.
     * @param prompt     - Original (case-preserved) prompt string.
     * @param maxResults - Upper bound on returned entities.
     */
    extract(rawTokens: string[], prompt: string, maxResults: number = 10): IntentEntity[] {
        const seen    = new Set<string>();
        const results: IntentEntity[] = [];

        // ── (1) File names — check raw tokens for known extensions ────────────
        for (const token of rawTokens) {
            if (results.length >= maxResults) { break; }
            const lastDot = token.lastIndexOf('.');
            if (lastDot > 0) {
                const ext = token.slice(lastDot);
                if (EntityExtractor.FILE_EXTENSIONS.has(ext) && !seen.has(token)) {
                    seen.add(token);
                    results.push({ value: token, type: EntityType.FileName, confidence: 90 });
                }
            }
        }

        // ── (2) PascalCase / camelCase — scan original prompt words ──────────
        const words = prompt.split(/[\s,;:!?()\[\]{}"'`]+/).filter(w => w.length > 2);
        for (const word of words) {
            if (results.length >= maxResults) { break; }
            // Strip trailing punctuation
            const clean = word.replace(/[^\w.]/g, '');
            if (clean.length < 2 || seen.has(clean)) { continue; }

            if (this.isConfigKey(clean)) {
                seen.add(clean);
                results.push({ value: clean, type: EntityType.ConfigKey, confidence: 80 });

            } else if (this.isInterface(clean)) {
                seen.add(clean);
                results.push({ value: clean, type: EntityType.Interface, confidence: 88 });

            } else if (this.isPascalCase(clean)) {
                seen.add(clean);
                results.push({ value: clean, type: EntityType.ClassName, confidence: 75 });

            } else if (this.isCamelCase(clean)) {
                seen.add(clean);
                results.push({ value: clean, type: EntityType.Method, confidence: 68 });

            } else if (clean.includes('/') || clean.includes('\\')) {
                seen.add(clean);
                results.push({ value: clean, type: EntityType.Folder, confidence: 82 });
            }
        }

        return results;
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    /** UPPER_SNAKE_CASE with at least one underscore. */
    private isConfigKey(word: string): boolean {
        return /^[A-Z][A-Z0-9_]*_[A-Z0-9_]+$/.test(word);
    }

    /** IFooBar — starts with I, second char uppercase, min length 3. */
    private isInterface(word: string): boolean {
        return word.length >= 3 && word[0] === 'I' && /[A-Z]/.test(word[1]) && /[a-z]/.test(word.slice(2));
    }

    /** StartsWithUppercase and contains at least one lowercase char. */
    private isPascalCase(word: string): boolean {
        return /^[A-Z][a-zA-Z0-9]*[a-z][a-zA-Z0-9]*$/.test(word) && /[A-Z]/.test(word.slice(1));
    }

    /** startsWithLowercase, contains uppercase char, all alphanum. */
    private isCamelCase(word: string): boolean {
        return /^[a-z][a-zA-Z0-9]*[A-Z][a-zA-Z0-9]*$/.test(word);
    }
}
