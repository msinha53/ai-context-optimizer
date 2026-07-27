import { CopilotPromptResult }  from '../../models/copilot/CopilotPromptResult';
import { CopilotWorkflowSummary } from '../../models/copilot/CopilotWorkflowSummary';

/**
 * Lightweight in-memory store for the last generated CopilotPromptResult.
 *
 * Shared between GenerateCopilotPromptCommand, PreviewCopilotPromptCommand,
 * CopyCopilotPromptCommand, and ExportCopilotPromptCommand.
 *
 * Workflow actions (copy, export) update the mutable workflow state
 * independently of the immutable CopilotPromptResult.
 */
export class CopilotResultStore {

    private _result:   CopilotPromptResult | null = null;
    private _copied:   boolean = false;
    private _exported: boolean = false;
    private _exportFormat: string | null = null;

    /** Stores a new generated result and resets workflow action flags. */
    setResult(result: CopilotPromptResult): void {
        this._result       = result;
        this._copied       = false;
        this._exported     = false;
        this._exportFormat = null;
    }

    /** Returns the last generated result, or null if none exists. */
    getResult(): CopilotPromptResult | null {
        return this._result;
    }

    /** Returns true if a result is available. */
    hasResult(): boolean {
        return this._result !== null;
    }

    /** Records that the prompt was copied to the clipboard. */
    markCopied(): void {
        this._copied = true;
    }

    /** Records that the prompt was exported in the given format. */
    markExported(format: string): void {
        this._exported     = true;
        this._exportFormat = format;
    }

    /** Returns the current workflow summary state. */
    getWorkflow(): CopilotWorkflowSummary {
        return {
            promptGenerated: this._result !== null,
            promptCopied:    this._copied,
            promptExported:  this._exported,
            exportFormat:    this._exportFormat,
            completedAt:     new Date().toISOString(),
        };
    }
}
