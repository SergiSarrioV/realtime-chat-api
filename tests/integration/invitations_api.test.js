process.env.NODE_ENV = 'test';

const request = require('supertest');
const Server = require('../../src/server');

// La emisión de invitaciones es solo para admin autenticado; sin token no se pasa
// validate_jwt. Estos tests comprueban que los endpoints están montados y protegidos.
const app = new Server().app;

describe('API REST — /api/invitations (integración, sin BD)', () => {

    test('POST /api/invitations sin token -> 401', async () => {
        const res = await request(app).post('/api/invitations').send({});
        expect(res.status).toBe(401);
    });

    test('GET /api/invitations sin token -> 401', async () => {
        const res = await request(app).get('/api/invitations');
        expect(res.status).toBe(401);
    });

    test('DELETE /api/invitations/:id sin token -> 401', async () => {
        const res = await request(app).delete('/api/invitations/abc');
        expect(res.status).toBe(401);
    });

    test('POST /api/invitations/accept es PÚBLICO: sin datos -> 400 (validación, no 401)', async () => {
        const res = await request(app).post('/api/invitations/accept').send({});
        expect(res.status).toBe(400);
    });
});
