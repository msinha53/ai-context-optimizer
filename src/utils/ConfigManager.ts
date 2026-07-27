import * as vscode from 'vscode';
import { CopilotPromptStyle } from '../models/copilot/CopilotPromptStyle';
import { TokenBudget }        from '../models/context/ContextBudget';

const SECTION = 'aiContextOptimizer';

/**
 * Typed accessor for all aiContextOptimizer configuration settings.
 *
 * Reads settings fresh on each call so runtime configuration changes
 * are honoured immediately without restarting the extension.
 */
export class ConfigManager {
    static enableSensitiveScanner(): boolean {
        return ConfigManager.get('enableSensitiveScanner', true);
    }

    static enableQualityAnalyzer(): boolean {
        return ConfigManager.get('enableQualityAnalyzer', true);
    }

    static enablePromptHistory(): boolean {
        return ConfigManager.get('enablePromptHistory', true);
    }

    static autoMaskSensitiveData(): boolean {
        return ConfigManager.get('autoMaskSensitiveData', false);
    }

    static showDashboardAfterOptimization(): boolean {
        return ConfigManager.get('showDashboardAfterOptimization', false);
    }

    /**
     * Auto-copy setting for the Prepare Prompt workflow.
     * Falls back to legacy copilot.autoCopyPrompt when the new setting
     * is not explicitly configured, preserving prior user preference.
     */
    static autoCopyPreparedPrompt(): boolean {
        const config = vscode.workspace.getConfiguration(SECTION);
        const configured = config.get<boolean>('autoCopyPreparedPrompt');
        if (configured !== undefined && configured !== null) {
            return configured;
        }
        return ConfigManager.copilotAutoCopyPrompt();
    }

    /** Duration in seconds the status bar item stays visible after an optimization. 0 = permanent. */
    static statusBarDurationSeconds(): number {
        return ConfigManager.get('statusBarDurationSeconds', 30);
    }

    // ── Copilot Integration (Sprint 3.4) ─────────────────────────────────────

    static copilotDefaultPromptStyle(): CopilotPromptStyle {
        return ConfigManager.get<CopilotPromptStyle>('copilot.defaultPromptStyle', CopilotPromptStyle.Balanced);
    }

    static copilotDefaultExportFormat(): string {
        return ConfigManager.get<string>('copilot.defaultExportFormat', 'markdown');
    }

    static copilotDefaultTokenBudget(): number {
        return ConfigManager.get<number>('copilot.defaultTokenBudget', TokenBudget.Budget32K);
    }

    static copilotAutoCopyPrompt(): boolean {
        return ConfigManager.get('copilot.autoCopyPrompt', true);
    }

    static copilotShowPromptPreview(): boolean {
        return ConfigManager.get('copilot.showPromptPreview', true);
    }

    /** Automatically attempt to open GitHub Copilot Chat after generation. */
    static copilotAutoOpenChat(): boolean {
        return ConfigManager.get('copilot.autoOpenChat', true);
    }

    /** Show the friendly completion notification after the one-click workflow. */
    static copilotShowCompletionNotification(): boolean {
        return ConfigManager.get('copilot.showCompletionNotification', true);
    }

    // ── Onboarding (RC3.3) ────────────────────────────────────────────────────

    /** Show the welcome onboarding message on first install. */
    static showWelcomeOnFirstRun(): boolean {
        return ConfigManager.get('showWelcomeOnFirstRun', true);
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private static get<T>(key: string, defaultValue: T): T {
        const value = vscode.workspace.getConfiguration(SECTION).get<T>(key);
        return (value !== undefined && value !== null) ? value : defaultValue;
    }
}
