process.env.SECRETORPRIVATEKEY = 'test-secret';

const jwt = require('jsonwebtoken');
const { jwtGenerate } = require('../../src/helpers/jwt_generate');

describe('jwtGenerate (access token)', () => {

    afterEach(() => {
        delete process.env.ACCESS_TOKEN_TTL;
    });

    test('firma un JWT con el uid en el payload', async () => {
        const token = await jwtGenerate('user-123');
        const decoded = jwt.verify(token, 'test-secret');
        expect(decoded.uid).toBe('user-123');
    });

    test('por defecto expira en 15 min (900 s)', async () => {
        const token = await jwtGenerate('u');
        const { iat, exp } = jwt.verify(token, 'test-secret');
        expect(exp - iat).toBe(900);
    });

    test('respeta ACCESS_TOKEN_TTL del entorno', async () => {
        process.env.ACCESS_TOKEN_TTL = '1h';
        const token = await jwtGenerate('u');
        const { iat, exp } = jwt.verify(token, 'test-secret');
        expect(exp - iat).toBe(3600);
    });

    test('el token no verifica con un secreto distinto', async () => {
        const token = await jwtGenerate('u');
        expect(() => jwt.verify(token, 'otro-secreto')).toThrow();
    });
});
