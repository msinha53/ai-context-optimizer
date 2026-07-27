import * as vscode from 'vscode';
import { IFirstRunExperienceService } from '../../interfaces/onboarding/IFirstRunExperienceService';
import { ICopilotAvailabilityService } from '../../interfaces/copilot/ICopilotAvailabilityService';
import { ConfigManager } from '../../utils/ConfigManager';
import { Constants } from '../../utils/Constants';

/**
 * RC3.3 – Smart First Run Experience & User Onboarding
 *
 * Shows the welcome dialog on first install and manages the lifetime of the
 * persistent onboarding banner inside the dashboard.
 */
export class FirstRunExperienceService implements IFirstRunExperienceService {

    constructor(
        private readonly globalState:          vscode.Memento,
        private readonly copilotAvailability:  ICopilotAvailabilityService,
    ) {}

    // ── IFirstRunExperienceService ────────────────────────────────────────────

    async runIfFirstTime(): Promise<void> {
        if (!ConfigManager.showWelcomeOnFirstRun()) { return; }
        if (this.globalState.get<boolean>(Constants.GlobalState.FIRST_RUN_COMPLETE)) { return; }

        // Mark as done first — avoids showing twice if the process crashes mid-flow.
        await this.globalState.update(Constants.GlobalState.FIRST_RUN_COMPLETE, true);

        // Copilot detection note (fire-and-forget, non-blocking)
        const availability = this.copilotAvailability.checkAvailability();
        if (availability.installed) {
            vscode.window.showInformationMessage(
                'AI Context Optimizer: GitHub Copilot detected — ' +
                'optimized prompts will automatically open in Copilot Chat.'
            );
        } else {
            vscode.window.showInformationMessage(
                'AI Context Optimizer: GitHub Copilot Chat is not installed. ' +
                'You can still generate prompts and copy them to any AI assistant.'
            );
        }

        // Welcome dialog
        const action = await vscode.window.showInformationMessage(
            'Welcome to AI Context Optimizer! ' +
            'This extension automatically builds your workspace index, ' +
            'creates a dependency graph, finds relevant files, ' +
            'and generates optimized AI-ready prompts. ' +
            'You only need one command: Generate Copilot Prompt.',
            'Generate Prompt',
            'Open Dashboard',
            'Learn More',
        );

        switch (action) {
            case 'Generate Prompt':
                vscode.commands.executeCommand(Constants.Commands.GENERATE_COPILOT_PROMPT);
                break;
            case 'Open Dashboard':
                vscode.commands.executeCommand(Constants.Commands.DASHBOARD);
                break;
            case 'Learn More':
                vscode.env.openExternal(vscode.Uri.parse(
                    'https://marketplace.visualstudio.com/items?itemName=mukeshsinha.ai-context-optimizer'
                ));
                break;
        }
    }

    shouldShowOnboardingBanner(): boolean {
        return !this.globalState.get<boolean>(Constants.GlobalState.ONBOARDING_BANNER_DISMISSED);
    }

    async dismissOnboardingBanner(): Promise<void> {
        await this.globalState.update(Constants.GlobalState.ONBOARDING_BANNER_DISMISSED, true);
    }
}
