/**
 * Concrete action the user wants to perform.
 *
 * Values are stable string literals for serialisation.
 */
export enum OperationType {
    Fix         = 'Fix',
    Create      = 'Create',
    Update      = 'Update',
    Delete      = 'Delete',
    Optimize    = 'Optimize',
    Explain     = 'Explain',
    Analyze     = 'Analyze',
    Find        = 'Find',
    Generate    = 'Generate',
    Compare     = 'Compare',
    Refactor    = 'Refactor',
    Navigate    = 'Navigate',
    Implement   = 'Implement',
    Review      = 'Review',
    Debug       = 'Debug',
    Design      = 'Design',
    Document    = 'Document',
    Validate    = 'Validate',
    Rename      = 'Rename',
    Extract     = 'Extract',
    Split       = 'Split',
    Merge       = 'Merge',
}
