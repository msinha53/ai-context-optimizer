/**
 * The type of signal that caused a file to be included.
 * Used to classify and deduplicate ExplanationReason entries.
 */
export enum ExplanationReasonType {
    IntentMatch          = 'IntentMatch',
    KeywordMatch         = 'KeywordMatch',
    SynonymMatch         = 'SynonymMatch',
    TechnologyMatch      = 'TechnologyMatch',
    OperationMatch       = 'OperationMatch',
    DependencyMatch      = 'DependencyMatch',
    ImplementationMatch  = 'ImplementationMatch',
    InterfaceMatch       = 'InterfaceMatch',
    NamespaceMatch       = 'NamespaceMatch',
    FileNameMatch        = 'FileNameMatch',
    ConfigurationMatch   = 'ConfigurationMatch',
    FolderMatch          = 'FolderMatch',
    RecentChange         = 'RecentChange',
    Popularity           = 'Popularity',
    ManualBoost          = 'ManualBoost',
    ExactEntityMatch     = 'ExactEntityMatch',
    FuzzyEntityMatch     = 'FuzzyEntityMatch',
}
