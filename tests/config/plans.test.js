const { PLANS, getPlan } = require('../../src/config/plans');

describe('config/plans (catálogo de planes)', () => {

    test('getPlan devuelve el plan del código dado', () => {
        expect(getPlan('team')).toBe(PLANS.team);
        expect(getPlan('business').max_rooms).toBe(50);
    });

    test('getPlan cae a free si el código es null o desconocido', () => {
        expect(getPlan(null)).toBe(PLANS.free);
        expect(getPlan(undefined)).toBe(PLANS.free);
        expect(getPlan('inexistente')).toBe(PLANS.free);
    });

    test('cada plan tiene código, nombre y límites numéricos positivos', () => {
        Object.entries(PLANS).forEach(([key, p]) => {
            expect(p.code).toBe(key);
            expect(typeof p.name).toBe('string');
            expect(typeof p.max_rooms).toBe('number');
            expect(p.max_rooms).toBeGreaterThan(0);
            expect(typeof p.max_workers).toBe('number');
            expect(p.max_workers).toBeGreaterThan(0);
        });
    });
});
