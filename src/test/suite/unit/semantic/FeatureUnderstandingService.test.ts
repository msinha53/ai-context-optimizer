import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { FeatureUnderstandingService } from '../../../../services/semantic/FeatureUnderstandingService';
import { BusinessVocabularyProvider } from '../../../../services/semantic/BusinessVocabularyProvider';
import { MockLogger } from '../../../mocks/MockLogger';

suite('FeatureUnderstandingService', () => {
    function buildService(): FeatureUnderstandingService {
        const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aco-feature-rules-'));
        const resourcesPath = path.join(tmpRoot, 'resources');
        fs.mkdirSync(resourcesPath, { recursive: true });
        fs.writeFileSync(
            path.join(resourcesPath, 'business-rules.json'),
            JSON.stringify({
                vocabulary: [
                    { canonical: 'upload', synonyms: ['import'], expansions: ['controller', 'service'] },
                    { canonical: 'unt', synonyms: ['untfile'], expansions: ['parser', 'file'] },
                    { canonical: 'authentication', synonyms: ['auth', 'login'], expansions: ['jwt', 'oauth'] },
                ],
                featureUnderstanding: {
                    features: [
                        { name: 'Upload', keywords: ['upload', 'import', 'file'] },
                        { name: 'Authentication', keywords: ['authentication', 'auth', 'login', 'jwt'] },
                        { name: 'Database', keywords: ['postgresql', 'sql', 'query'] },
                    ],
                    entityTerms: ['unt', 'las', 'witsml'],
                    operationTerms: ['improve', 'optimize', 'fix'],
                },
            }),
            'utf8',
        );

        const provider = new BusinessVocabularyProvider(resourcesPath, new MockLogger());
        return new FeatureUnderstandingService(provider, new MockLogger());
    }

    test('detects Upload feature and UNT entity from prompt terms', () => {
        const service = buildService();
        const result = service.analyze({
            prompt: 'Please improve UNT upload feature',
            keywords: ['please', 'improve', 'unt', 'upload', 'feature'],
            maxCandidates: 100,
            indexVersion: 'idx-a',
            graphVersion: null,
            intentAnalysis: null,
        });

        assert.strictEqual(result.detectedFeature, 'Upload');
        assert.strictEqual(result.detectedBusinessEntity, 'unt');
        assert.ok(result.businessVocabularyMatches.includes('unt'));
        assert.ok(result.detectedOperations.includes('improve'));
    });

    test('detects Authentication feature when auth terms are present', () => {
        const service = buildService();
        const result = service.analyze({
            prompt: 'Improve authentication and login flow',
            keywords: ['improve', 'authentication', 'login', 'flow'],
            maxCandidates: 100,
            indexVersion: 'idx-b',
            graphVersion: null,
            intentAnalysis: null,
        });

        assert.strictEqual(result.detectedFeature, 'Authentication');
        assert.ok(result.candidateFeatures.includes('Authentication'));
    });
});
