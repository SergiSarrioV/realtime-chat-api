jest.mock('../../src/models/company', () => ({ findById: jest.fn() }));
jest.mock('../../src/helpers/plan', () => ({ assertCanCreateRoom: jest.fn() }));

const Company = require('../../src/models/company');
const { assertCanCreateRoom } = require('../../src/helpers/plan');
const { requireRoomQuota } = require('../../src/middlewares/plan_limits');

const oid = (v) => ({ toString: () => String(v) });

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

describe('plan_limits middleware — requireRoomQuota', () => {

    test('402 si assertCanCreateRoom no autoriza (límite/plan inactivo)', async () => {
        Company.findById.mockResolvedValue({ _id: 'c1', status: 'active' });
        assertCanCreateRoom.mockResolvedValue({ ok: false, error: 'Límite de salas alcanzado' });
        const req = { user: { company_id: oid('c1') } };
        const res = mockRes();
        const next = jest.fn();

        await requireRoomQuota(req, res, next);

        expect(res.status).toHaveBeenCalledWith(402);
        expect(next).not.toHaveBeenCalled();
    });

    test('next() e inyecta req.company si hay cuota', async () => {
        const company = { _id: 'c1', status: 'active' };
        Company.findById.mockResolvedValue(company);
        assertCanCreateRoom.mockResolvedValue({ ok: true });
        const req = { user: { company_id: oid('c1') } };
        const res = mockRes();
        const next = jest.fn();

        await requireRoomQuota(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(req.company).toBe(company);
    });

    test('403 si la empresa no existe', async () => {
        Company.findById.mockResolvedValue(null);
        const req = { user: { company_id: oid('c1') } };
        const res = mockRes();
        const next = jest.fn();

        await requireRoomQuota(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(assertCanCreateRoom).not.toHaveBeenCalled();
    });
});
