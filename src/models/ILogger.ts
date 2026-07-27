/**
 * Logging abstraction.
 * Depend on ILogger throughout the codebase; inject the concrete Logger
 * from the composition root (extension.ts) so implementations can be
 * swapped without touching service code.
 */
export interface ILogger {
    debug(message: string): void;
    info(message: string): void;
    warn(message: string): void;
    /** Pass the raw error object so the logger can extract stack traces. */
    error(message: string, error?: unknown): void;
}
