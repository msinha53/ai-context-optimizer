import { IDependencyGraphService } from '../../interfaces/dependency/IDependencyGraphService';
import { DependencyGraph }         from '../../models/dependency/DependencyGraph';
import { DependencyStatistics }    from '../../models/dependency/DependencyStatistics';

/** Null-object IDependencyGraphService stub — graph is always absent. */
export class MockDependencyGraphService implements IDependencyGraphService {
    getGraph():       DependencyGraph | null   { return null; }
    isBuilding():     boolean                  { return false; }
    getStatistics():  DependencyStatistics | null { return null; }
    onGraphReady(_handler: (graph: DependencyGraph) => void): void { /* no-op */ }
    async buildGraph():   Promise<DependencyGraph> { return new DependencyGraph([], [], new Date().toISOString(), 0); }
    async rebuildGraph(): Promise<DependencyGraph> { return new DependencyGraph([], [], new Date().toISOString(), 0); }
}
