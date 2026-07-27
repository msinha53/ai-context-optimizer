/**
 * RC3.3 – Smart First Run Experience & User Onboarding
 *
 * Responsible for showing the welcome dialog on first install and managing
 * the persistent onboarding banner shown inside the dashboard.
 */
export interface IFirstRunExperienceService {
    /**
     * Shows the welcome onboarding flow if this is the first time the
     * extension has been activated.  Safe to call on every activation;
     * the service is idempotent (uses globalState to track completion).
     */
    runIfFirstTime(): Promise<void>;

    /**
     * Returns true while the dashboard onboarding banner should be visible.
     * Becomes false permanently after the user dismisses it.
     */
    shouldShowOnboardingBanner(): boolean;

    /** Permanently marks the dashboard onboarding banner as dismissed. */
    dismissOnboardingBanner(): Promise<void>;
}
