jest.mock('../../src/models/invitation', () => ({
    create: jest.fn(),
    findOne: jest.fn(),
    deleteOne: jest.fn(),
    findOneAndUpdate: jest.fn()
}));

const crypto = require('crypto');
const Invitation = require('../../src/models/invitation');
const {
    issueInvitation,
    findValidInvitation,
    consumeInvitation,
    revokeInvitation
} = require('../../src/helpers/invitation');

const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');

describe('invitation helper', () => {

    test('issueInvitation guarda el HASH (no el token) y devuelve { token, invitation }', async () => {
        Invitation.create.mockResolvedValue({ _id: 'inv1' });
        const { token, invitation } = await issueInvitation({ company_id: 'c1', created_by: 'u1' });

        expect(typeof token).toBe('string');
        expect(token.length).toBeGreaterThan(0);
        expect(Invitation.create).toHaveBeenCalledTimes(1);

        const stored = Invitation.create.mock.calls[0][0];
        expect(stored.company_id).toBe('c1');
        expect(stored.created_by).toBe('u1');
        expect(stored.token_hash).toBe(sha256(token));
        expect(stored.token_hash).not.toBe(token); // nunca en claro
        expect(stored.expires_at instanceof Date).toBe(true);
        expect(stored.expires_at.getTime()).toBeGreaterThan(Date.now());
        expect(invitation).toEqual({ _id: 'inv1' });
    });

    test('findValidInvitation devuelve null si no existe', async () => {
        Invitation.findOne.mockResolvedValue(null);
        expect(await findValidInvitation('x')).toBeNull();
    });

    test('findValidInvitation devuelve null si ya está usada', async () => {
        Invitation.findOne.mockResolvedValue({ _id: 'd', used_at: new Date(), expires_at: new Date(Date.now() + 100000) });
        expect(await findValidInvitation('x')).toBeNull();
    });

    test('findValidInvitation devuelve null y borra el doc si está caducada', async () => {
        Invitation.findOne.mockResolvedValue({ _id: 'd1', used_at: null, expires_at: new Date(Date.now() - 1000) });
        Invitation.deleteOne.mockResolvedValue({});
        expect(await findValidInvitation('x')).toBeNull();
        expect(Invitation.deleteOne).toHaveBeenCalledWith({ _id: 'd1' });
    });

    test('findValidInvitation devuelve el doc si es válido, sin usar y no caducado', async () => {
        const doc = { _id: 'd2', used_at: null, expires_at: new Date(Date.now() + 100000) };
        Invitation.findOne.mockResolvedValue(doc);
        expect(await findValidInvitation('x')).toBe(doc);
    });

    test('findValidInvitation con token vacío no consulta BD', async () => {
        expect(await findValidInvitation('')).toBeNull();
        expect(Invitation.findOne).not.toHaveBeenCalled();
    });

    test('consumeInvitation marca used_at de forma atómica (solo si válida)', async () => {
        const doc = { _id: 'd3', used_at: new Date() };
        Invitation.findOneAndUpdate.mockResolvedValue(doc);
        const res = await consumeInvitation('tok');

        expect(res).toBe(doc);
        const [filter, update] = Invitation.findOneAndUpdate.mock.calls[0];
        expect(filter.token_hash).toBe(sha256('tok'));
        expect(filter.used_at).toBeNull();
        expect(update.used_at instanceof Date).toBe(true);
    });

    test('revokeInvitation borra por id + empresa (acotado al tenant)', async () => {
        Invitation.deleteOne.mockResolvedValue({});
        await revokeInvitation('inv1', 'c1');
        expect(Invitation.deleteOne).toHaveBeenCalledWith({ _id: 'inv1', company_id: 'c1' });
    });
});
