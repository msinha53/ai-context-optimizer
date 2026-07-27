import * as vscode from 'vscode';

import { ICopilotAvailabilityService } from '../../interfaces/copilot/ICopilotAvailabilityService';
import { ILogger }                     from '../../models/ILogger';
import { CopilotAvailability }         from '../../models/copilot/CopilotAvailability';

// ── Well-known extension identifiers ─────────────────────────────────────────

/** Primary Copilot Chat extension ID as published on the VS Code Marketplace. */
const COPILOT_CHAT_ID = 'GitHub.copilot-chat';

/**
 * Ordered list of VS Code commands tried when opening Copilot Chat.
 * The first command that does not throw is considered a success.
 * Using published commands only — no undocumented internals.
 */
const OPEN_CHAT_COMMANDS = [
    'workbench.panel.chat.view.copilot.focus',
    'workbench.action.chat.open',
    'github.copilot.chat.focus',
] as const;

// ── Service ───────────────────────────────────────────────────────────────────

/**
 * Detects GitHub Copilot Chat availability and provides a best-effort
 * mechanism to open the Chat panel via the VS Code command API.
 *
 * All public methods are safe to call even when Copilot is not installed.
 * Failures are caught internally and surfaced through return values so the
 * one-click workflow can degrade gracefully without interrupting the user.
 */
export class CopilotAvailabilityService implements ICopilotAvailabilityService {

    constructor(private readonly _logger: ILogger) {}

    // ── ICopilotAvailabilityService ───────────────────────────────────────────

    /**
     * Synchronously interrogates the VS Code extension registry.
     * Completes in <20 ms — no I/O, no async operations.
     */
    checkAvailability(): CopilotAvailability {
        const ext = vscode.extensions.getExtension(COPILOT_CHAT_ID);

        const installed = ext !== undefined;
        const enabled   = installed && ext.isActive;
        // The packageJSON field is typed as `any` in VS Code's extension API
        const version   = (ext?.packageJSON as Record<string, unknown> | undefined)?.['version'] as string | undefined ?? null;

        const result: CopilotAvailability = {
            installed,
            enabled,
            version,
            extensionId: COPILOT_CHAT_ID,
            checkedAt:   new Date().toISOString(),
        };

        if (installed) {
            this._logger.info(
                `[CopilotAvailabilityService] Copilot Chat detected` +
                `${version ? ` v${version}` : ''} (active: ${enabled}).`
            );
        } else {
            this._logger.info('[CopilotAvailabilityService] Copilot Chat not detected.');
        }

        return result;
    }

    /**
     * Tries each known command for opening the Copilot Chat panel in order,
     * stopping at the first success.  Never throws.
     */
    async tryOpenCopilotChat(): Promise<boolean> {
        for (const cmd of OPEN_CHAT_COMMANDS) {
            try {
                await vscode.commands.executeCommand(cmd);
                this._logger.info(`[CopilotAvailabilityService] Copilot Chat opened via command "${cmd}".`);
                return true;
            } catch {
                // Command not registered or failed — try next.
            }
        }

        this._logger.info('[CopilotAvailabilityService] All Copilot Chat open commands failed.');
        return false;
    }
}
