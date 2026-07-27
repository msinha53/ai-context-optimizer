import { IDependencyQueryService, DependencyNodeSummary } from '../../interfaces/dependency/query/IDependencyQueryService';
import { DependencyNodeType }        from '../../models/dependency/DependencyType';
import { DependencyQueryResult }     from '../../models/dependency/query/DependencyQueryResult';
import { DependencyPath }            from '../../models/dependency/query/DependencyPath';
import { DependencyCycle }           from '../../models/dependency/query/DependencyCycle';
import { DependencyImpactReport }    from '../../models/dependency/query/DependencyImpactReport';
import { DependencyQueryStatistics } from '../../models/dependency/query/DependencyQueryStatistics';
import { QuerySearchOptions }        from '../../models/dependency/query/QuerySearchOptions';

const EMPTY_RESULT: DependencyQueryResult = {
    nodeId: '', nodeSummary: null,
    directDependencies: [], indirectDependencies: [],
    totalDirectCount: 0, totalIndirectCount: 0, maxDepth: 0,
};

const EMPTY_STATS: DependencyQueryStatistics = {
    averageGraphDepth: 0, maximumGraphDepth: 0,
    averageConnectivity: 0, mostConnectedNode: null, mostReferencedNode: null,
    totalCycles: 0, isolatedNodeCount: 0,
};

/** No-op IDependencyQueryService stub. Returns empty results for all queries. */
export class MockDependencyQueryService implements IDependencyQueryService {
    findDependencies(_id: string):   DependencyQueryResult { return { ...EMPTY_RESULT, nodeId: _id }; }
    findDependents(_id: string):     DependencyQueryResult { return { ...EMPTY_RESULT, nodeId: _id }; }
    findDirectDependencies(_id: string):   DependencyNodeSummary[] { return []; }
    findIndirectDependencies(_id: string): DependencyNodeSummary[] { return []; }
    findShortestPath(_s: string, _t: string): DependencyPath | null { return null; }
    findCycles():                        DependencyCycle[]          { return []; }
    findMostConnectedNodes(_n: number):  DependencyNodeSummary[]    { return []; }
    findLeastConnectedNodes(_n: number): DependencyNodeSummary[]    { return []; }
    findIsolatedNodes():                 DependencyNodeSummary[]    { return []; }
    findNodesByType(_t: DependencyNodeType): DependencyNodeSummary[] { return []; }
    findNodesByName(_k: string, _opts?: QuerySearchOptions): DependencyNodeSummary[] { return []; }
    findNamespaces():             DependencyNodeSummary[] { return []; }
    findConfigurationNodes():     DependencyNodeSummary[] { return []; }
    findNodesByRelativePath(_p: string): DependencyNodeSummary[]    { return []; }
    searchNodes(_q: string, _opts?: QuerySearchOptions): DependencyNodeSummary[] { return []; }
    getNodeById(_id: string): DependencyNodeSummary | null { return null; }
    generateImpactReport(_id: string): DependencyImpactReport {
        return {
            node: null, directDependencies: [], indirectDependencies: [],
            affectedFiles: [], affectedSymbols: [], dependencyDepth: 0, connectivityScore: 0,
        };
    }
    getQueryStatistics(): DependencyQueryStatistics { return EMPTY_STATS; }
}
