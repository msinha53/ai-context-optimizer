import { ContextFile, ContextSectionType } from './ContextFile';

/** Human-readable display label for each section type. */
export const SECTION_TITLES: Record<ContextSectionType, string> = {
    'primary':            'Primary Files',
    'direct-dependency':  'Direct Dependencies',
    'interface':          'Interfaces',
    'implementation':     'Implementations',
    'configuration':      'Configuration',
    'shared-model':       'Shared Models',
    'supporting':         'Supporting Files',
};

/** Stable ordering index for each section type (lower = shown first). */
export const SECTION_ORDER: ContextSectionType[] = [
    'primary',
    'direct-dependency',
    'interface',
    'implementation',
    'configuration',
    'shared-model',
    'supporting',
];

/**
 * A named group of contextually related files within a context package.
 */
export interface ContextSection {
    readonly type:        ContextSectionType;
    /** Display title derived from SECTION_TITLES. */
    readonly title:       string;
    readonly files:       ContextFile[];
    /** Sum of estimatedTokens across all files in this section. */
    readonly totalTokens: number;
}
