/**
 * A configuration entry produced by ConfigurationGenerator.
 *
 * Secret-looking values are masked before they reach the dashboard or AI prompt.
 */
export interface SmartContextConfiguration {
    /** Configuration key or setting name. */
    readonly key:      string;
    /** Value string (masked to "[MASKED]" when isMasked is true). */
    readonly value:    string;
    /** Origin: 'json' | 'yaml' | 'env' | 'xml' | 'config' | 'unknown'. */
    readonly source:   string;
    /** True when the value was replaced with "[MASKED]" due to secret detection. */
    readonly isMasked: boolean;
}
