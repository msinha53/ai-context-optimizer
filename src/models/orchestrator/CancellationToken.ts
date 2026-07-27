/**
 * Lightweight cancellation token passed to pipeline operations.
 *
 * The current implementation is a stub for future long-running operations
 * (e.g. remote LLM calls, large workspace indexing).  Callers that do not
 * need cancellation should pass `NoCancellationToken`.
 */
export interface CancellationToken {
    readonly isCancelled: boolean;
}

/** Convenience constant for synchronous callers that never cancel. */
export const NoCancellationToken: CancellationToken = Object.freeze({ isCancelled: false });
