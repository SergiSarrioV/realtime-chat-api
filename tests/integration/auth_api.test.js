process.env.NODE_ENV = 'test';

const request = require('supertest');
const Server = require('../../src/server');

// El refactor de `server.js` permite construir la app SIN conectar a Mongo/RabbitMQ
// ni arrancar sockets. Estos tests ejercitan la cadena middleware/routing/seguridad
// de punta a punta por HTTP, sin necesidad de base de datos.
const app = new Server().app;

describe('API REST — integración (Supertest, sin BD)', () => {

    test('GET /api/auth/ sin token -> 401', async () => {
        const res = await request(app).get('/api/auth/');
        expect(res.status).toBe(401);
    });

    test('GET /api/users/get_contacts sin token -> 401', async () => {
        const res = await request(app).get('/api/users/get_contacts');
        expect(res.status).toBe(401);
    });

    test('PUT /api/users/update/:id sin token -> 401 (endpoint protegido)', async () => {
        const res = await request(app).put('/api/users/update/abc').send({ name: 'x' });
        expect(res.status).toBe(401);
    });

    test('POST /api/auth/login con email inválido y password corta -> 400', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'no-mail', password: '123' });
        expect(res.status).toBe(400);
    });

    test('POST /api/auth/refresh sin refreshToken -> 400 (validación)', async () => {
        const res = await request(app).post('/api/auth/refresh').send({});
        expect(res.status).toBe(400);
    });

    test('las respuestas llevan cabeceras de seguridad de helmet', async () => {
        const res = await request(app).get('/api/auth/');
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        expect(res.headers).not.toHaveProperty('x-powered-by'); // helmet lo elimina
    });

    test('ruta desconocida -> 404', async () => {
        const res = await request(app).get('/api/ruta-inexistente');
        expect(res.status).toBe(404);
    });
});
