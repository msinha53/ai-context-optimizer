/**
 * Structural role of a file within a context package.
 *
 * Values are stable string literals so they can be safely serialised to the
 * dashboard and displayed as badges in the generated prompt.
 *
 * The ordering below is the canonical priority order used by the
 * DependencyAwareRanker — lower numeric values rank higher.
 */
export enum FileRole {
    /** The exact target entity the user's prompt refers to. */
    Primary       = 'Primary',
    /** An interface directly implemented or used by the target. */
    Interface     = 'Interface',
    /** A base class directly extended by the target. */
    BaseClass     = 'Base Class',
    /** A class or service the target directly references (import/call). */
    Dependency    = 'Dependency',
    /** A storage/repository class that the target reads from or writes to. */
    Storage       = 'Storage',
    /** A plain domain model / entity class used by the target. */
    Model         = 'Model',
    /** A data transfer object used across layer boundaries. */
    DTO           = 'DTO',
    /** A utility or helper class with no direct structural coupling. */
    Utility       = 'Utility',
    /** A test file for the target or one of its dependencies. */
    Test          = 'Test',
    /** A configuration or settings file. */
    Configuration = 'Configuration',
    /** An auto-generated file (*.g.ts, obj/, dist/, …). */
    Generated     = 'Generated',
    /** A file from outside the workspace (npm package, system lib, …). */
    External      = 'External',
}

/**
 * The numeric ranking priority for each FileRole.
 *
 * Lower = higher priority in the context selection order.
 * Used by DependencyAwareRanker to override the semantic score for
 * SingleClass scope pipelines.
 */
export const FILE_ROLE_PRIORITY: Readonly<Record<FileRole, number>> = {
    [FileRole.Primary]:       10,
    [FileRole.Interface]:     20,
    [FileRole.BaseClass]:     30,
    [FileRole.Dependency]:    40,
    [FileRole.Storage]:       50,
    [FileRole.Model]:         60,
    [FileRole.DTO]:           70,
    [FileRole.Utility]:       80,
    [FileRole.Test]:          90,
    [FileRole.Configuration]: 95,
    [FileRole.Generated]:     98,
    [FileRole.External]:      99,
};

/**
 * The synthetic ranking score assigned to each FileRole in SingleClass mode.
 *
 * These scores override the semantic relevance score so that structural
 * dependencies always win over coincidental keyword matches.
 */
export const FILE_ROLE_SCORE: Readonly<Record<FileRole, number>> = {
    [FileRole.Primary]:       100,
    [FileRole.Interface]:      90,
    [FileRole.BaseClass]:      85,
    [FileRole.Dependency]:     75,
    [FileRole.Storage]:        70,
    [FileRole.Model]:          65,
    [FileRole.DTO]:            60,
    [FileRole.Utility]:        50,
    [FileRole.Test]:           40,
    [FileRole.Configuration]:  35,
    [FileRole.Generated]:      10,
    [FileRole.External]:        5,
};
