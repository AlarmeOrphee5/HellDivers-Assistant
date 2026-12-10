import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Test the helper functions directly - they're pure functions
import { createProgressBar, formatNumber } from '../commands.js';

describe('Command Helpers', () => {
    describe('createProgressBar', () => {
        it('should create empty bar for 0%', () => {
            const bar = createProgressBar(0, 100);
            expect(bar).toBe('░░░░░░░░░░░░░░░░░░░░ 0%');
        });

        it('should create full bar for 100%', () => {
            const bar = createProgressBar(100, 100);
            expect(bar).toBe('████████████████████ 100%');
        });

        it('should create half bar for 50%', () => {
            const bar = createProgressBar(50, 100);
            expect(bar).toBe('██████████░░░░░░░░░░ 50%');
        });

        it('should handle values over max', () => {
            const bar = createProgressBar(150, 100);
            expect(bar).toBe('████████████████████ 100%');
        });

        it('should use custom length', () => {
            const bar = createProgressBar(50, 100, 10);
            expect(bar).toBe('█████░░░░░ 50%');
        });
    });

    describe('formatNumber', () => {
        it('should format numbers under 1000', () => {
            expect(formatNumber(500)).toBe('500');
            expect(formatNumber(999)).toBe('999');
        });

        it('should format thousands with K', () => {
            expect(formatNumber(1500)).toBe('1.5K');
            expect(formatNumber(9999)).toBe('10.0K'); // toFixed(1) behavior
        });

        it('should format millions with M', () => {
            expect(formatNumber(1500000)).toBe('1.5M');
            expect(formatNumber(9999999)).toBe('10.0M'); // toFixed(1) behavior
        });
    });
});