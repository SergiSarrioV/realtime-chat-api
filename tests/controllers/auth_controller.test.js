jest.mock('../../src/models/user.js', () => ({ findOne: jest.fn() }));
jest.mock('bcryptjs', () => ({ compareSync: jest.fn() }));
jest.mock('../../src/helpers/jwt_generate.js', () => ({ jwtGenerate: jest.fn() }));
jest.mock('../../src/helpers/refresh_token.js', () => ({
    issueRefreshToken: jest.fn(),
    findValidRefreshToken: jest.fn(),
    revokeRefreshToken: jest.fn()
}));

const User = require('../../src/models/user.js');
const bcryptjs = require('bcryptjs');
const { jwtGenerate } = require('../../src/helpers/jwt_generate.js');
const {
    issueRefreshToken,
    findValidRefreshToken,
    revokeRefreshToken
} = require('../../src/helpers/refresh_token.js');
const { login, refresh, logout } = require('../../src/controllers/auth_controller');

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

describe('auth_controller · login', () => {

    test('400 si el usuario (email) no existe', async () => {
        User.findOne.mockResolvedValue(null);
        const res = mockRes();
        await login({ body: { email: 'a@b.c', password: 'x' } }, res);
        expect(res.status).toHaveBeenCalledWith(400);
    });

    test('400 si la contraseña no coincide', async () => {
        User.findOne.mockResolvedValue({ _id: 'u1', password: 'hash' });
        bcryptjs.compareSync.mockReturnValue(false);
        const res = mockRes();
        await login({ body: { email: 'a@b.c', password: 'bad' } }, res);
        expect(res.status).toHaveBeenCalledWith(400);
    });

    test('devuelve user + accessToken + refreshToken con credenciales válidas', async () => {
        const user = { _id: 'u1', password: 'hash' };
        User.findOne.mockResolvedValue(user);
        bcryptjs.compareSync.mockReturnValue(true);
        jwtGenerate.mockResolvedValue('access-tok');
        issueRefreshToken.mockResolvedValue('refresh-tok');
        const res = mockRes();
        await login({ body: { email: 'a@b.c', password: 'good' } }, res);
        expect(issueRefreshToken).toHaveBeenCalledWith('u1');
        expect(res.json).toHaveBeenCalledWith({ user, accessToken: 'access-tok', refreshToken: 'refresh-tok' });
    });
});

describe('auth_controller · refresh', () => {

    test('401 si el refresh token es inválido o caducado', async () => {
        findValidRefreshToken.mockResolvedValue(null);
        const res = mockRes();
        await refresh({ body: { refreshToken: 'x' } }, res);
        expect(res.status).toHaveBeenCalledWith(401);
    });

    test('rota: revoca el refresh usado y devuelve un par nuevo', async () => {
        findValidRefreshToken.mockResolvedValue({ user_id: 'u1' });
        jwtGenerate.mockResolvedValue('new-access');
        issueRefreshToken.mockResolvedValue('new-refresh');
        const res = mockRes();
        await refresh({ body: { refreshToken: 'old' } }, res);
        expect(revokeRefreshToken).toHaveBeenCalledWith('old');
        expect(issueRefreshToken).toHaveBeenCalledWith('u1');
        expect(res.json).toHaveBeenCalledWith({ accessToken: 'new-access', refreshToken: 'new-refresh' });
    });
});

describe('auth_controller · logout', () => {

    test('revoca el refresh token indicado', async () => {
        const res = mockRes();
        await logout({ body: { refreshToken: 'tok' } }, res);
        expect(revokeRefreshToken).toHaveBeenCalledWith('tok');
        expect(res.json).toHaveBeenCalledWith({ msg: 'Sesión cerrada' });
    });
});
