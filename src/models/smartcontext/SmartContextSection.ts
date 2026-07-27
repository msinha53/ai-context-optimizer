/**
 * A single content section produced by one ISmartContextGenerator for one file.
 *
 * Content is a compact, AI-ready formatted string.
 * Priority controls section ordering within a SmartContextFile (lower = first).
 */
export interface SmartContextSection {
    /** Which generator produced this section (for deduplication and logging). */
    readonly generatorId: string;
    /** Human-readable section title (e.g. "Summary", "Methods", "Dependencies"). */
    readonly title:       string;
    /**
     * Compact AI-ready text block.  Never contains raw source code.
     * Example:
     *   File: AuthService.ts
     *   Role: Primary file - directly matches the prompt
     *   Symbols: IAuthService, AuthService, login, logout
     */
    readonly content:     string;
    /** Estimated token cost of this section (chars / 4 rounded up). */
    readonly tokens:      number;
    /** Section ordering position – lower values appear first. */
    readonly priority:    number;
    /** Count of items in this section (methods, dependencies, symbols, etc.). */
    readonly itemCount:   number;
}
