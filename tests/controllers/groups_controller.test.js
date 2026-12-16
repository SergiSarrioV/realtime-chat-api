// Mocks de los modelos para ejercitar el controlador sin BD.
jest.mock('../../src/models/group', () => {
    const Group = jest.fn(function (doc) {
        Object.assign(this, doc);
        this.save = jest.fn().mockResolvedValue(this);
    });
    Group.findById = jest.fn();
    return Group;
});
jest.mock('../../src/models/user', () => ({ findById: jest.fn() }));
jest.mock('../../src/helpers/plan', () => ({ refreshUsage: jest.fn().mockResolvedValue() }));

const Group = require('../../src/models/group');
const User = require('../../src/models/user');
const { refreshUsage } = require('../../src/helpers/plan');
const {
    groupsPost, groupAddUser,
    roomMembers, roomRemoveMember, roomBlockMember
} = require('../../src/controllers/groups_controller');

// Imitación mínima de un ObjectId con .equals (compara por su representación).
const oid = (v) => ({ equals: (o) => String(o) === String(v), toString: () => String(v) });

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

// Nota: la validación de sala/tenant/admin y de "pertenecer a una empresa" vive
// ahora en los middlewares de authz (ver tests/middlewares/authz.test.js). Estos
// tests cubren la lógica que queda en el controlador.
describe('groups_controller — tenencia multi-tenant (Sprint 2)', () => {

    describe('groupsPost', () => {
        test('la sala hereda company_id de la empresa del creador', async () => {
            const req = { user: { _id: 'admin1', company_id: oid('c1') }, body: { name: 'Turno A' } };
            const res = mockRes();

            await groupsPost(req, res, jest.fn());

            expect(Group).toHaveBeenCalledWith(expect.objectContaining({
                name: 'Turno A',
                company_id: req.user.company_id,
                admin_id: 'admin1'
            }));
            expect(res.json).toHaveBeenCalled();
        });

        test('refresca el snapshot de uso de la empresa tras crear la sala', async () => {
            const company = { _id: 'c1', save: jest.fn() };
            const req = { user: { _id: 'admin1', company_id: oid('c1') }, company, body: { name: 'Turno B' } };
            const res = mockRes();

            await groupsPost(req, res, jest.fn());

            expect(refreshUsage).toHaveBeenCalledWith(company);
            expect(res.json).toHaveBeenCalled();
        });
    });

    describe('groupAddUser (usa req.room de requireRoomMembership)', () => {
        test('404 si el trabajador objetivo es de otra empresa', async () => {
            User.findById.mockResolvedValue({ company_id: oid('otra') });
            const req = {
                user: { _id: 'admin1', company_id: oid('c1') },
                room: { members: [], save: jest.fn() },
                body: { userId: 'u2' }
            };
            const res = mockRes();

            await groupAddUser(req, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(404);
        });

        test('el admin añade a un trabajador de su empresa -> ok', async () => {
            const save = jest.fn().mockResolvedValue();
            User.findById.mockResolvedValue({ company_id: oid('c1') });
            const req = {
                user: { _id: 'admin1', company_id: oid('c1') },
                room: { members: [{ user_id: oid('admin1'), role: 'admin' }], save },
                body: { userId: 'u2' }
            };
            const res = mockRes();

            await groupAddUser(req, res, jest.fn());

            expect(save).toHaveBeenCalled();
            expect(res.json).toHaveBeenCalledWith({ msg: 'Usuario agregado a la sala' });
        });
    });
});

describe('groups_controller — gestión de miembros (Sprint 2 S6)', () => {

    describe('roomMembers', () => {
        test('devuelve los miembros de la sala (populados)', async () => {
            const populate = jest.fn().mockResolvedValue();
            const members = [{ user_id: oid('u1'), role: 'admin' }];
            const req = { room: { members, populate } };
            const res = mockRes();

            await roomMembers(req, res, jest.fn());

            expect(populate).toHaveBeenCalled();
            expect(res.json).toHaveBeenCalledWith({ members });
        });
    });

    describe('roomRemoveMember', () => {
        test('400 si se intenta expulsar al admin/dueño de la sala', async () => {
            const req = { params: { userId: 'admin1' }, room: { admin_id: oid('admin1'), members: [], save: jest.fn() } };
            const res = mockRes();

            await roomRemoveMember(req, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(400);
        });

        test('expulsa a un miembro y guarda', async () => {
            const save = jest.fn().mockResolvedValue();
            const room = { admin_id: oid('admin1'), members: [{ user_id: oid('u2'), role: 'member' }], save };
            const req = { params: { userId: 'u2' }, room };
            const res = mockRes();

            await roomRemoveMember(req, res, jest.fn());

            expect(room.members.length).toBe(0);
            expect(save).toHaveBeenCalled();
            expect(res.json).toHaveBeenCalledWith({ msg: 'Miembro expulsado de la sala' });
        });

        test('404 si el usuario no es miembro de la sala', async () => {
            const req = { params: { userId: 'ghost' }, room: { admin_id: oid('admin1'), members: [{ user_id: oid('u2'), role: 'member' }], save: jest.fn() } };
            const res = mockRes();

            await roomRemoveMember(req, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(404);
        });
    });

    describe('roomBlockMember', () => {
        test('bloquea a un miembro (blocked=true) y guarda', async () => {
            const save = jest.fn().mockResolvedValue();
            const member = { user_id: oid('u2'), role: 'member', blocked: false };
            const req = { params: { userId: 'u2' }, body: { blocked: true }, room: { admin_id: oid('admin1'), members: [member], save } };
            const res = mockRes();

            await roomBlockMember(req, res, jest.fn());

            expect(member.blocked).toBe(true);
            expect(save).toHaveBeenCalled();
            expect(res.json).toHaveBeenCalledWith({ msg: 'Miembro bloqueado' });
        });

        test('404 si el miembro no existe', async () => {
            const req = { params: { userId: 'ghost' }, body: {}, room: { admin_id: oid('admin1'), members: [], save: jest.fn() } };
            const res = mockRes();

            await roomBlockMember(req, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(404);
        });
    });
});
