jest.mock('../../src/models/group', () => ({ countDocuments: jest.fn() }));
jest.mock('../../src/models/user', () => ({ countDocuments: jest.fn() }));

const Group = require('../../src/models/group');
const User = require('../../src/models/user');
const { billingBlocked, assertCanCreateRoom, assertCanAddWorker, refreshUsage } = require('../../src/helpers/plan');

// Empresa mínima; por defecto activa y plan 'free' (max_rooms 1, max_workers 3).
const company = (over = {}) => ({ _id: 'c1', status: 'active', plan_code: 'free', ...over });

describe('helpers/plan (límites por plan)', () => {

    describe('billingBlocked', () => {
        test('bloquea suspended y cancelled', () => {
            expect(billingBlocked({ status: 'suspended' })).toBe(true);
            expect(billingBlocked({ status: 'cancelled' })).toBe(true);
        });
        test('permite trial, active y past_due (periodo de gracia)', () => {
            expect(billingBlocked({ status: 'trial' })).toBe(false);
            expect(billingBlocked({ status: 'active' })).toBe(false);
            expect(billingBlocked({ status: 'past_due' })).toBe(false);
        });
    });

    describe('assertCanCreateRoom', () => {
        test('ok si el uso está por debajo del límite del plan (free=1)', async () => {
            Group.countDocuments.mockResolvedValue(0);
            const r = await assertCanCreateRoom(company());
            expect(r.ok).toBe(true);
            expect(Group.countDocuments).toHaveBeenCalledWith({ company_id: 'c1' });
        });
        test('no ok (402) si se alcanzó el límite de salas', async () => {
            Group.countDocuments.mockResolvedValue(1); // free.max_rooms = 1
            const r = await assertCanCreateRoom(company());
            expect(r.ok).toBe(false);
            expect(r.error).toMatch(/salas/i);
        });
        test('no ok si la facturación está inactiva (ni siquiera cuenta)', async () => {
            const r = await assertCanCreateRoom(company({ status: 'suspended' }));
            expect(r.ok).toBe(false);
            expect(Group.countDocuments).not.toHaveBeenCalled();
        });
        test('respeta el límite mayor de un plan superior (team=10)', async () => {
            Group.countDocuments.mockResolvedValue(5);
            const r = await assertCanCreateRoom(company({ plan_code: 'team' }));
            expect(r.ok).toBe(true);
        });
    });

    describe('assertCanAddWorker', () => {
        test('ok si hay asientos libres (free=3) y solo cuenta workers', async () => {
            User.countDocuments.mockResolvedValue(2);
            const r = await assertCanAddWorker(company());
            expect(r.ok).toBe(true);
            expect(User.countDocuments).toHaveBeenCalledWith({ company_id: 'c1', company_role: 'worker' });
        });
        test('no ok (402) si se alcanzó el límite de trabajadores', async () => {
            User.countDocuments.mockResolvedValue(3);
            const r = await assertCanAddWorker(company());
            expect(r.ok).toBe(false);
            expect(r.error).toMatch(/trabajadores/i);
        });
        test('no ok si la facturación está inactiva (ni siquiera cuenta)', async () => {
            const r = await assertCanAddWorker(company({ status: 'cancelled' }));
            expect(r.ok).toBe(false);
            expect(User.countDocuments).not.toHaveBeenCalled();
        });
    });

    describe('refreshUsage', () => {
        test('recalcula usage desde los conteos reales y persiste', async () => {
            Group.countDocuments.mockResolvedValue(2);
            User.countDocuments.mockResolvedValue(4);
            const save = jest.fn().mockResolvedValue();
            const c = { _id: 'c1', save };
            await refreshUsage(c);
            expect(c.usage).toEqual({ active_rooms: 2, active_workers: 4 });
            expect(save).toHaveBeenCalled();
        });
    });
});
