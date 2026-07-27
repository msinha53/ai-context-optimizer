/**
 * Technology stack / framework detected in the prompt.
 *
 * Values are stable string literals for serialisation.
 */
export enum TechnologyType {
    DotNet      = 'DotNet',
    Angular     = 'Angular',
    React       = 'React',
    SignalR     = 'SignalR',
    Kafka       = 'Kafka',
    PostgreSQL  = 'PostgreSQL',
    Azure       = 'Azure',
    Docker      = 'Docker',
    Kubernetes  = 'Kubernetes',
    REST        = 'REST',
    GraphQL     = 'GraphQL',
    SQL         = 'SQL',
    JSON        = 'JSON',
    YAML        = 'YAML',
    TypeScript  = 'TypeScript',
    JavaScript  = 'JavaScript',
    Other       = 'Other',
}
