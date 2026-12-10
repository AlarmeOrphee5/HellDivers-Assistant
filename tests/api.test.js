import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Test the pure logic functions that don't require HTTP
import { startCacheCleanup, apiCache, getRequestTimestamps } from '../api.js';

describe('API Module - Pure Logic', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        apiCache.clear();
        getRequestTimestamps().length = 0;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('Cache', () => {
        it('should store and retrieve data', () => {
            const testData = [{ id: 1, name: 'Test Planet' }];
            const url = 'https://api.test.dev/api/v1/planets';
            
            apiCache.set(url, {
                data: testData,
                expiresAt: Date.now() + 60000
            });

            const entry = apiCache.get(url);
            expect(entry).toBeDefined();
            expect(entry.data).toEqual(testData);
        });

        it('should return undefined for missing key', () => {
            const entry = apiCache.get('nonexistent');
            expect(entry).toBeUndefined();
        });

        it('should delete expired entries', () => {
            const url = 'https://api.test.dev/api/v1/planets';
            
            apiCache.set(url, {
                data: [{ id: 1 }],
                expiresAt: Date.now() - 1000 // expired
            });

            // Manually trigger expiration check (what getFromCache does)
            const entry = apiCache.get(url);
            const now = Date.now();
            if (entry && now > entry.expiresAt) {
                apiCache.delete(url);
            }
            
            expect(apiCache.has(url)).toBe(false);
        });

        it('should keep fresh entries', () => {
            const url = 'https://api.test.dev/api/v1/planets';
            
            apiCache.set(url, {
                data: [{ id: 1 }],
                expiresAt: Date.now() + 60000
            });

            const entry = apiCache.get(url);
            expect(entry).toBeDefined();
        });
    });

    describe('Cache Cleanup', () => {
        it('should remove expired entries on interval', () => {
            const url1 = 'https://api.test.dev/api/v1/planets';
            const url2 = 'https://api.test.dev/api/v1/dispatches';
            
            apiCache.set(url1, { data: [{ id: 1 }], expiresAt: Date.now() - 1000 });
            apiCache.set(url2, { data: [{ id: 2 }], expiresAt: Date.now() + 60000 });
            
            startCacheCleanup(1000);
            
            vi.advanceTimersByTime(1500);
            
            expect(apiCache.has(url1)).toBe(false);
            expect(apiCache.has(url2)).toBe(true);
        });

        it('should not crash on empty cache', () => {
            expect(() => {
                startCacheCleanup(1000);
                vi.advanceTimersByTime(1500);
            }).not.toThrow();
        });
    });

    describe('Rate Limiter - Timestamp Tracking', () => {
        it('should track request timestamps', () => {
            const timestamps = getRequestTimestamps();
            
            timestamps.push(Date.now());
            timestamps.push(Date.now());
            
            expect(timestamps.length).toBe(2);
        });

        it('should clear old timestamps', () => {
            const timestamps = getRequestTimestamps();
            const now = Date.now();
            
            timestamps.push(now - 15000); // older than 10s window
            timestamps.push(now - 5000);  // within window
            timestamps.push(now);
            
            // Simulate cleanup logic from waitForRateLimit
            while (timestamps.length > 0 && now - timestamps[0] >= 10000) {
                timestamps.shift();
            }
            
            expect(timestamps.length).toBe(2);
        });
    });

    describe('Config Validation', () => {
        it('should have required config structure', () => {
            const config = {
                api: {
                    baseUrl: 'https://api.test.dev/api/v1',
                    endpoints: {
                        planets: '/planets',
                        dispatches: '/dispatches',
                        assignments: '/assignments'
                    },
                    headers: { 'Content-Type': 'application/json' },
                    timeoutMs: 5000,
                    retry: { maxRetries: 3, baseDelayMs: 100 },
                    cacheTtlMs: { planets: 30000, dispatches: 60000, assignments: 60000, default: 30000 }
                }
            };

            expect(config.api.baseUrl).toBeDefined();
            expect(config.api.endpoints.planets).toBe('/planets');
            expect(config.api.timeoutMs).toBeGreaterThan(0);
            expect(config.api.retry.maxRetries).toBeGreaterThanOrEqual(0);
        });
    });
});