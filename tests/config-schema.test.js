import { describe, it, expect } from 'vitest';
import { validateConfig, ConfigSchema, InternalConfigSchema } from '../config-schema.js';

describe('Config Schema Validation', () => {
    const minimalValidConfig = {
        nom_salon: 'test-channel',
        token: 'valid.token.here',
        chemins: {},
        couleursFaction: {},
        parametresImage: {},
        api: {
            baseUrl: 'https://api.helldivers2.dev/api/v1',
            endpoints: { planets: '/planets', dispatches: '/dispatches', assignments: '/assignments' },
            headers: { 'X-Super-Client': 'Test', 'Content-Type': 'application/json' },
            timeoutMs: 10000,
            retry: { maxRetries: 3, baseDelayMs: 2000 },
            cacheTtlMs: { planets: 30000, dispatches: 60000, assignments: 60000, default: 30000 }
        },
        cron: { dispatches: '*/10 * * * *', assignments: '0 * * * *', mapConflit: '0 */2 * * *' },
        cacheCleanupIntervalMs: 300000,
        logLevel: 'info'
    };

    describe('ConfigSchema', () => {
        it('should accept minimal valid config with defaults', () => {
            const result = ConfigSchema.parse(minimalValidConfig);

            expect(result.nom_salon).toBe('test-channel');
            expect(result.chemins.memoire).toBe('./data/memoire.json');
            expect(result.chemins.logs).toBe('./logs/logs.txt');
            expect(result.couleursFaction.Humans).toBe('0x388E3CFF');
            expect(result.parametresImage.rayon).toBe(10);
            expect(result.parametresImage.tailleImage).toBe(1400);
            expect(result.api.baseUrl).toBe('https://api.helldivers2.dev/api/v1');
            expect(result.api.timeoutMs).toBe(10000);
            expect(result.api.retry.maxRetries).toBe(3);
            expect(result.api.retry.baseDelayMs).toBe(2000);
            expect(result.cron.dispatches).toBe('*/10 * * * *');
        });

        it('should reject missing required fields', () => {
            const invalid = { ...minimalValidConfig };
            delete invalid.token;

            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });

        it('should reject empty token', () => {
            const invalid = { ...minimalValidConfig, token: '' };
            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });

        it('should reject empty nom_salon', () => {
            const invalid = { ...minimalValidConfig, nom_salon: '' };
            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });

        it('should reject invalid hex color format', () => {
            const invalid = {
                ...minimalValidConfig,
                couleursFaction: { Humans: 'invalid-color' }
            };
            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });

        it('should accept valid hex colors (6 or 8 chars)', () => {
            const valid = {
                ...minimalValidConfig,
                couleursFaction: {
                    Humans: '0x388E3C',     // 6 chars
                    Automaton: '0xD32F2FFF' // 8 chars with alpha
                }
            };
            const result = ConfigSchema.parse(valid);
            expect(result.couleursFaction.Humans).toBe('0x388E3C');
            expect(result.couleursFaction.Automaton).toBe('0xD32F2FFF');
        });

        it('should reject tailleImage > 2000', () => {
            const invalid = {
                ...minimalValidConfig,
                parametresImage: { tailleImage: 2500 }
            };
            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });

        it('should reject negative rayon', () => {
            const invalid = {
                ...minimalValidConfig,
                parametresImage: { rayon: -5 }
            };
            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });

        it('should reject invalid logLevel', () => {
            const invalid = { ...minimalValidConfig, logLevel: 'verbose' };
            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });

        it('should accept all valid logLevels', () => {
            const levels = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];
            for (const level of levels) {
                const valid = { ...minimalValidConfig, logLevel: level };
                expect(() => ConfigSchema.parse(valid)).not.toThrow();
            }
        });

        it('should reject invalid URL in baseUrl', () => {
            const invalid = {
                ...minimalValidConfig,
                api: { ...minimalValidConfig.api, baseUrl: 'not-a-url' }
            };
            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });

        it('should reject endpoints not starting with /', () => {
            const invalid = {
                ...minimalValidConfig,
                api: { ...minimalValidConfig.api, endpoints: { ...minimalValidConfig.api.endpoints, planets: 'planets' } }
            };
            expect(() => ConfigSchema.parse(invalid)).toThrow();
        });
    });

    describe('validateConfig (full pipeline)', () => {
        it('should produce valid internal CONFIG', () => {
            const CONFIG = validateConfig(minimalValidConfig);

            // Check structure
            expect(CONFIG).toHaveProperty('chemins');
            expect(CONFIG).toHaveProperty('couleursFaction');
            expect(CONFIG).toHaveProperty('parametresImage');
            expect(CONFIG).toHaveProperty('parametresDiscord');
            expect(CONFIG).toHaveProperty('api');
            expect(CONFIG).toHaveProperty('cron');
            expect(CONFIG).toHaveProperty('cacheCleanupIntervalMs');
            expect(CONFIG).toHaveProperty('logLevel');

            // Check parametresDiscord uses direct values
            expect(CONFIG.parametresDiscord.nom_salon).toBe('test-channel');
            expect(CONFIG.parametresDiscord.token).toBe('valid.token.here');
        });

        it('should preserve all API config', () => {
            const customApi = {
                baseUrl: 'https://custom.api.dev/v1',
                endpoints: { planets: '/planets', dispatches: '/dispatches', assignments: '/assignments' },
                headers: { 'X-Custom': 'header' },
                timeoutMs: 5000,
                retry: { maxRetries: 5, baseDelayMs: 1000 },
                cacheTtlMs: { planets: 10000, dispatches: 20000, assignments: 30000, default: 15000 }
            };

            const config = { ...minimalValidConfig, api: customApi };
            const CONFIG = validateConfig(config);

            expect(CONFIG.api.baseUrl).toBe('https://custom.api.dev/v1');
            expect(CONFIG.api.timeoutMs).toBe(5000);
            expect(CONFIG.api.retry.maxRetries).toBe(5);
            expect(CONFIG.api.cacheTtlMs.planets).toBe(10000);
        });
    });

    describe('InternalConfigSchema', () => {
        it('should validate transformed CONFIG', () => {
            const CONFIG = validateConfig(minimalValidConfig);
            expect(() => InternalConfigSchema.parse(CONFIG)).not.toThrow();
        });

        it('should reject CONFIG missing required fields', () => {
            const invalid = { ...validateConfig(minimalValidConfig) };
            delete invalid.parametresDiscord;
            expect(() => InternalConfigSchema.parse(invalid)).toThrow();
        });
    });
});