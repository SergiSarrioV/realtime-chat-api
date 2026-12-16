jest.mock('../../src/models/refresh_token', () => ({
    create: jest.fn(),
    findOne: jest.fn(),
    deleteOne: jest.fn()
}));

const crypto = require('crypto');
const RefreshToken = require('../../src/models/refresh_token');
const {
    issueRefreshToken,
    findValidRefreshToken,
    revokeRefreshToken
} = require('../../src/helpers/refresh_token');

const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');

describe('refresh_token helper', () => {

    test('issueRefreshToken guarda el HASH (no el token en claro) y devuelve el token', async () => {
        RefreshToken.create.mockResolvedValue({});
        const token = await issueRefreshToken('user-1');

        expect(typeof token).toBe('string');
        expect(token.length).toBeGreaterThan(0);
        expect(RefreshToken.create).toHaveBeenCalledTimes(1);

        const stored = RefreshToken.create.mock.calls[0][0];
        expect(stored.user_id).toBe('user-1');
        expect(stored.token_hash).toBe(sha256(token));
        expect(stored.token_hash).not.toBe(token); // nunca en claro
        expect(stored.expires_at instanceof Date).toBe(true);
        expect(stored.expires_at.getTime()).toBeGreaterThan(Date.now());
    });

    test('findValidRefreshToken devuelve null si no existe', async () => {
        RefreshToken.findOne.mockResolvedValue(null);
        expect(await findValidRefreshToken('x')).toBeNull();
    });

    test('findValidRefreshToken devuelve null y borra el doc si está caducado', async () => {
        RefreshToken.findOne.mockResolvedValue({ _id: 'd1', expires_at: new Date(Date.now() - 1000) });
        RefreshToken.deleteOne.mockResolvedValue({});
        expect(await findValidRefreshToken('x')).toBeNull();
        expect(RefreshToken.deleteOne).toHaveBeenCalledWith({ _id: 'd1' });
    });

    test('findValidRefreshToken devuelve el doc si es válido y no ha caducado', async () => {
        const doc = { _id: 'd2', expires_at: new Date(Date.now() + 100000) };
        RefreshToken.findOne.mockResolvedValue(doc);
        expect(await findValidRefreshToken('x')).toBe(doc);
    });

    test('findValidRefreshToken con token vacío devuelve null sin consultar BD', async () => {
        expect(await findValidRefreshToken('')).toBeNull();
        expect(RefreshToken.findOne).not.toHaveBeenCalled();
    });

    test('revokeRefreshToken borra por el hash del token', async () => {
        RefreshToken.deleteOne.mockResolvedValue({});
        await revokeRefreshToken('tok');
        expect(RefreshToken.deleteOne).toHaveBeenCalledWith({ token_hash: sha256('tok') });
    });
});
