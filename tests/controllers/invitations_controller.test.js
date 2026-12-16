jest.mock('../../src/helpers/invitation', () => ({
    issueInvitation: jest.fn(),
    revokeInvitation: jest.fn(),
    findValidInvitation: jest.fn(),
    consumeInvitation: jest.fn()
}));
jest.mock('../../src/models/group', () => ({ findById: jest.fn(), updateOne: jest.fn() }));
jest.mock('../../src/models/invitation', () => ({ find: jest.fn() }));
jest.mock('../../src/models/user', () => {
    const User = jest.fn(function (doc) {
        Object.assign(this, doc);
        this._id = 'new-user';
        this.save = jest.fn().mockResolvedValue(this);
    });
    User.findOne = jest.fn();
    return User;
});
jest.mock('../../src/models/company', () => ({ findById: jest.fn() }));
jest.mock('../../src/helpers/plan', () => ({
    assertCanAddWorker: jest.fn(),
    refreshUsage: jest.fn().mockResolvedValue()
}));
jest.mock('../../src/helpers/jwt_generate', () => ({ jwtGenerate: jest.fn().mockResolvedValue('access-tok') }));
jest.mock('../../src/helpers/refresh_token', () => ({ issueRefreshToken: jest.fn().mockResolvedValue('refresh-tok') }));

const { issueInvitation, revokeInvitation, findValidInvitation, consumeInvitation } = require('../../src/helpers/invitation');
const Group = require('../../src/models/group');
const Invitation = require('../../src/models/invitation');
const User = require('../../src/models/user');
const Company = require('../../src/models/company');
const { assertCanAddWorker, refreshUsage } = require('../../src/helpers/plan');
const {
    createInvitation, getInvitations, deleteInvitation, acceptInvitation
} = require('../../src/controllers/invitations_controller');

const oid = (v) => ({ equals: (o) => String(o) === String(v), toString: () => String(v) });

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

describe('invitations_controller', () => {

    // Por defecto: empresa existente con asientos libres (el gate de S8 pasa).
    // Cada test puede sobreescribir estos mocks para forzar el 402.
    beforeEach(() => {
        Company.findById.mockResolvedValue({ _id: 'c1', status: 'active' });
        assertCanAddWorker.mockResolvedValue({ ok: true });
    });

    describe('createInvitation', () => {
        test('emite invitación de empresa (sin sala) -> 201 con token', async () => {
            issueInvitation.mockResolvedValue({ token: 'plain-tok', invitation: { _id: 'inv1' } });
            const req = { user: { _id: 'u1', company_id: oid('c1') }, body: {} };
            const res = mockRes();

            await createInvitation(req, res, jest.fn());

            expect(issueInvitation).toHaveBeenCalledWith(expect.objectContaining({
                company_id: req.user.company_id, created_by: 'u1', room_id: null
            }));
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({ token: 'plain-tok', invitation: { _id: 'inv1' } });
        });

        test('404 si la sala indicada es de otra empresa (no emite)', async () => {
            Group.findById.mockResolvedValue({ company_id: oid('otra') });
            const req = { user: { _id: 'u1', company_id: oid('c1') }, body: { room_id: 'r1' } };
            const res = mockRes();

            await createInvitation(req, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(404);
            expect(issueInvitation).not.toHaveBeenCalled();
        });

        test('402 si la empresa alcanzó el límite de trabajadores (no emite)', async () => {
            assertCanAddWorker.mockResolvedValue({ ok: false, error: 'Límite de trabajadores alcanzado' });
            const req = { user: { _id: 'u1', company_id: oid('c1') }, body: {} };
            const res = mockRes();

            await createInvitation(req, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(402);
            expect(issueInvitation).not.toHaveBeenCalled();
        });
    });

    describe('getInvitations', () => {
        test('lista las invitaciones de la empresa (sin token_hash)', async () => {
            const select = jest.fn().mockResolvedValue([{ _id: 'inv1' }]);
            Invitation.find.mockReturnValue({ select });
            const req = { user: { company_id: oid('c1') } };
            const res = mockRes();

            await getInvitations(req, res, jest.fn());

            expect(Invitation.find).toHaveBeenCalledWith({ company_id: req.user.company_id });
            expect(select).toHaveBeenCalledWith('-token_hash');
            expect(res.json).toHaveBeenCalledWith({ invitations: [{ _id: 'inv1' }] });
        });
    });

    describe('deleteInvitation', () => {
        test('revoca la invitación acotada a la empresa', async () => {
            revokeInvitation.mockResolvedValue();
            const req = { user: { company_id: oid('c1') }, params: { id: 'inv1' } };
            const res = mockRes();

            await deleteInvitation(req, res, jest.fn());

            expect(revokeInvitation).toHaveBeenCalledWith('inv1', req.user.company_id);
            expect(res.json).toHaveBeenCalledWith({ msg: 'Invitación revocada' });
        });
    });

    describe('acceptInvitation (canje público)', () => {
        const body = { token: 'tok', name: 'Ana', email: 'a@x.com', phone: '600', password: 'secret123' };

        test('400 si la invitación no es válida (no consume)', async () => {
            findValidInvitation.mockResolvedValue(null);
            const res = mockRes();

            await acceptInvitation({ body }, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(400);
            expect(consumeInvitation).not.toHaveBeenCalled();
        });

        test('400 si ya existe un usuario con ese email/phone en la empresa (no consume)', async () => {
            findValidInvitation.mockResolvedValue({ company_id: 'c1', room_id: null, role: 'member' });
            User.findOne.mockResolvedValue({ _id: 'dup' });
            const res = mockRes();

            await acceptInvitation({ body }, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(400);
            expect(consumeInvitation).not.toHaveBeenCalled();
        });

        test('402 si la empresa alcanzó el límite de asientos (no consume la invitación)', async () => {
            findValidInvitation.mockResolvedValue({ company_id: 'c1', room_id: null, role: 'member' });
            User.findOne.mockResolvedValue(null);
            assertCanAddWorker.mockResolvedValue({ ok: false, error: 'Límite de trabajadores alcanzado' });
            const res = mockRes();

            await acceptInvitation({ body }, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(402);
            expect(consumeInvitation).not.toHaveBeenCalled();
        });

        test('400 si la invitación se consumió en carrera (consume -> null; no crea usuario)', async () => {
            findValidInvitation.mockResolvedValue({ company_id: 'c1', room_id: null, role: 'member' });
            User.findOne.mockResolvedValue(null);
            consumeInvitation.mockResolvedValue(null);
            const res = mockRes();

            await acceptInvitation({ body }, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(400);
            expect(User).not.toHaveBeenCalled();
        });

        test('crea el trabajador (company_role worker), lo une a la sala y devuelve tokens', async () => {
            findValidInvitation.mockResolvedValue({ company_id: 'c1', room_id: 'r1', role: 'member' });
            User.findOne.mockResolvedValue(null);
            consumeInvitation.mockResolvedValue({ company_id: 'c1', room_id: 'r1', role: 'member' });
            Group.updateOne.mockResolvedValue({});
            const res = mockRes();

            await acceptInvitation({ body }, res, jest.fn());

            expect(User).toHaveBeenCalledWith(expect.objectContaining({
                name: 'Ana', email: 'a@x.com', company_id: 'c1', company_role: 'worker'
            }));
            // La contraseña se guarda hasheada, nunca en claro.
            expect(User.mock.calls[0][0].password).not.toBe('secret123');
            expect(Group.updateOne).toHaveBeenCalledWith(
                { _id: 'r1', company_id: 'c1' },
                expect.objectContaining({ $push: expect.anything() })
            );
            expect(refreshUsage).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                accessToken: 'access-tok', refreshToken: 'refresh-tok'
            }));
        });
    });
});
