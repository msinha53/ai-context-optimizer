import { DomainRuleConfiguration } from '../../models/domain/DomainRule';

export interface IDomainRuleProvider {
    getConfiguration(): DomainRuleConfiguration;
}
