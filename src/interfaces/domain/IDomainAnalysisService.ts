import { DomainAnalysis } from '../../models/domain/DomainAnalysis';

export interface IDomainAnalysisService {
    analyze(query: string, keywords: string[], detectedTechnologies: string[]): DomainAnalysis;
}
