process.env.SECRETORPRIVATEKEY = 'test-secret';

jest.mock('../../src/models/user.js', () => ({ findById: jest.fn() }));

const User = require('../../src/models/user.js');
const jwt = require('jsonwebtoken');
const { validate_jwt } = require('../../src/middlewares/jwt_validator');

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};
const reqWithAuth = (header) => ({
    header: (name) => (name === 'Authorization' ? header : undefined)
});

describe('validate_jwt', () => {

    test('401 si falta la cabecera Authorization', async () => {
        const res = mockRes();
        const next = jest.fn();
        await validate_jwt(reqWithAuth(undefined), res, next);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    test('401 si el formato no es "Bearer <token>"', async () => {
        const res = mockRes();
        const next = jest.fn();
        await validate_jwt(reqWithAuth('Token abc'), res, next);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    test('401 si el token es inválido', async () => {
        const res = mockRes();
        const next = jest.fn();
        await validate_jwt(reqWithAuth('Bearer not-a-jwt'), res, next);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    test('401 si el usuario del token no existe en BD', async () => {
        User.findById.mockResolvedValue(null);
        const token = jwt.sign({ uid: 'u1' }, 'test-secret');
        const res = mockRes();
        const next = jest.fn();
        await validate_jwt(reqWithAuth(`Bearer ${token}`), res, next);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    test('carga req.user y llama next() con un token válido', async () => {
        const fakeUser = { id: 'u1', name: 'Ana' };
        User.findById.mockResolvedValue(fakeUser);
        const token = jwt.sign({ uid: 'u1' }, 'test-secret');
        const req = reqWithAuth(`Bearer ${token}`);
        const res = mockRes();
        const next = jest.fn();
        await validate_jwt(req, res, next);
        expect(User.findById).toHaveBeenCalledWith('u1');
        expect(req.user).toBe(fakeUser);
        expect(next).toHaveBeenCalledTimes(1);
    });
});
