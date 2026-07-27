/**
 * The kind of entity extracted from the prompt.
 */
export enum EntityType {
    FileName    = 'FileName',
    ClassName   = 'ClassName',
    Interface   = 'Interface',
    Namespace   = 'Namespace',
    Method      = 'Method',
    ConfigKey   = 'ConfigKey',
    Folder      = 'Folder',
    Project     = 'Project',
}

/**
 * A named entity detected inside the prompt.
 *
 * Entity extraction is purely heuristic — confidence reflects how
 * certain the extractor is that the token represents the given type.
 */
export interface IntentEntity {
    /** The raw token value as it appeared in the prompt. */
    readonly value:      string;
    /** Classification of this entity. */
    readonly type:       EntityType;
    /** Extraction confidence: 0 – 100. */
    readonly confidence: number;
}
