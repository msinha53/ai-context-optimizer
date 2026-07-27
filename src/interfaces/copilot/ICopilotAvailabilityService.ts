import { CopilotAvailability } from '../../models/copilot/CopilotAvailability';

/**
 * Detects the presence and readiness of GitHub Copilot Chat and provides a
 * safe, best-effort mechanism to open the Chat panel.
 *
 * Constraints:
 * - MUST NOT use undocumented VS Code or Copilot internal APIs.
 * - MUST NOT throw; all failures are surfaced through return values.
 * - Detection MUST complete in <20 ms (synchronous extension registry lookup).
 * - Opening Chat MUST degrade gracefully when the extension is absent or the
 *   command is unavailable.
 */
export interface ICopilotAvailabilityService {
    /**
     * Synchronously checks whether the GitHub Copilot Chat extension is
     * installed and active.
     *
     * Returns a CopilotAvailability snapshot — never throws.
     * Target: <20 ms (synchronous VS Code extension registry lookup).
     */
    checkAvailability(): CopilotAvailability;

    /**
     * Attempts to open the GitHub Copilot Chat panel using the official
     * VS Code command API.
     *
     * Returns true when the panel was opened successfully, false otherwise.
     * Never throws — all failures are caught and logged internally.
     */
    tryOpenCopilotChat(): Promise<boolean>;
}
