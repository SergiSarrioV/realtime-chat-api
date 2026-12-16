process.env.NODE_ENV = 'test';

const request = require('supertest');
const Server = require('../../src/server');

// El prefijo /api/rooms es un alias de producto de /api/groups (mismos sub-paths).
// Sin token no se pasa validate_jwt: estos tests comprueban que el alias está
// montado y protegido.
const app = new Server().app;

describe('API REST — alias /api/rooms (integración, sin BD)', () => {

    test('GET /api/rooms/all_groups sin token -> 401 (alias montado y protegido)', async () => {
        const res = await request(app).get('/api/rooms/all_groups');
        expect(res.status).toBe(401);
    });

    test('POST /api/rooms/create_group sin token -> 401', async () => {
        const res = await request(app).post('/api/rooms/create_group').send({ name: 'Turno A' });
        expect(res.status).toBe(401);
    });

    test('GET /api/rooms/:roomId/members sin token -> 401 (gestión de miembros protegida)', async () => {
        const res = await request(app).get('/api/rooms/abc/members');
        expect(res.status).toBe(401);
    });
});
