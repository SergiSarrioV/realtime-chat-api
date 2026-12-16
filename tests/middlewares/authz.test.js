jest.mock('../../src/models/group', () => ({ findById: jest.fn() }));

const Group = require('../../src/models/group');
const { requireCompany, requireCompanyRole, requireRoomMembership } = require('../../src/middlewares/authz');

const oid = (v) => ({ equals: (o) => String(o) === String(v), toString: () => String(v) });

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

describe('authz middlewares', () => {

    describe('requireCompany', () => {
        test('403 si el usuario no pertenece a una empresa', () => {
            const res = mockRes();
            const next = jest.fn();
            requireCompany({ user: { company_id: null } }, res, next);
            expect(res.status).toHaveBeenCalledWith(403);
            expect(next).not.toHaveBeenCalled();
        });

        test('next() si pertenece a una empresa', () => {
            const res = mockRes();
            const next = jest.fn();
            requireCompany({ user: { company_id: oid('c1') } }, res, next);
            expect(next).toHaveBeenCalled();
        });
    });

    describe('requireCompanyRole', () => {
        test('403 si el rol de empresa no coincide', () => {
            const res = mockRes();
            const next = jest.fn();
            requireCompanyRole('company_admin')({ user: { company_id: oid('c1'), company_role: 'worker' } }, res, next);
            expect(res.status).toHaveBeenCalledWith(403);
            expect(next).not.toHaveBeenCalled();
        });

        test('next() si el rol coincide', () => {
            const res = mockRes();
            const next = jest.fn();
            requireCompanyRole('company_admin')({ user: { company_id: oid('c1'), company_role: 'company_admin' } }, res, next);
            expect(next).toHaveBeenCalled();
        });
    });

    describe('requireRoomMembership', () => {
        test('404 si la sala es de otra empresa (no se revela existencia)', async () => {
            Group.findById.mockResolvedValue({ company_id: oid('otra'), admin_id: oid('a'), members: [] });
            const res = mockRes();
            const next = jest.fn();
            await requireRoomMembership('admin')({ user: { _id: 'a', company_id: oid('c1') }, params: {}, body: { groupId: 'g1' } }, res, next);
            expect(res.status).toHaveBeenCalledWith(404);
            expect(next).not.toHaveBeenCalled();
        });

        test('403 si es miembro pero no admin (se exige admin)', async () => {
            Group.findById.mockResolvedValue({
                company_id: oid('c1'), admin_id: oid('otro'),
                members: [{ user_id: oid('u1'), role: 'member' }]
            });
            const res = mockRes();
            const next = jest.fn();
            await requireRoomMembership('admin')({ user: { _id: 'u1', company_id: oid('c1') }, params: {}, body: { groupId: 'g1' } }, res, next);
            expect(res.status).toHaveBeenCalledWith(403);
        });

        test('next() e inyecta req.room si es admin de la sala', async () => {
            const group = { company_id: oid('c1'), admin_id: oid('u1'), members: [{ user_id: oid('u1'), role: 'admin' }] };
            Group.findById.mockResolvedValue(group);
            const req = { user: { _id: 'u1', company_id: oid('c1') }, params: {}, body: { groupId: 'g1' } };
            const res = mockRes();
            const next = jest.fn();
            await requireRoomMembership('admin')(req, res, next);
            expect(next).toHaveBeenCalled();
            expect(req.room).toBe(group);
        });
    });
});
