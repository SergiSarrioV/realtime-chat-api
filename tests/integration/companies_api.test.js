process.env.NODE_ENV = 'test';

const request = require('supertest');
const Server = require('../../src/server');

// Igual que auth_api.test.js: la app se construye sin conectar a Mongo/RabbitMQ.
// Sin token válido no se puede pasar `validate_jwt`, así que estos tests cubren la
// protección de los endpoints de empresa (401). El happy-path con BD queda para los
// tests de flujo con Mongo real (CI).
const app = new Server().app;

describe('API REST — /api/companies (integración, sin BD)', () => {

    test('POST /api/companies sin token -> 401 (endpoint protegido)', async () => {
        const res = await request(app).post('/api/companies').send({ name: 'Acme' });
        expect(res.status).toBe(401);
    });

    test('GET /api/companies/me sin token -> 401 (endpoint protegido)', async () => {
        const res = await request(app).get('/api/companies/me');
        expect(res.status).toBe(401);
    });
});
