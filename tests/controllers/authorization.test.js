// users_controller importa socketManager (que arrastra RabbitMQ); lo mockeamos
// para poder cargar el controlador sin efectos secundarios en los tests.
jest.mock('../../src/sockets/socketManager', () => ({}));

const { getMessages } = require('../../src/controllers/messages_controller');
const { getSettings, updateSettings } = require('../../src/controllers/settings_controller');
const { getNotifications } = require('../../src/controllers/notifications_controller');
const { usersUpdate, deleteUser, deleteContact } = require('../../src/controllers/users_controller');

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};
// La identidad viene del token (req.user); estos checks responden 403 ANTES de
// tocar la BD cuando el :id de la URL no coincide con req.user.id.
const req = (userId, params) => ({ user: { id: userId }, params, body: {} });

describe('Autorización (IDOR): 403 al operar sobre recursos ajenos', () => {

    test('GET /messages/between: 403 si el usuario no participa en la conversación', async () => {
        const res = mockRes();
        await getMessages(req('u1', { user1_id: 'u2', user2_id: 'u3' }), res);
        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('GET /settings/user/:id: 403 si no es del usuario', async () => {
        const res = mockRes();
        await getSettings(req('u1', { user_id: 'u2' }), res);
        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('PUT /settings/user/:id: 403 si no es del usuario', async () => {
        const res = mockRes();
        await updateSettings(req('u1', { user_id: 'u2' }), res);
        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('GET /notifications/user/:id: 403 si no es del usuario', async () => {
        const res = mockRes();
        await getNotifications(req('u1', { user_id: 'u2' }), res);
        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('PUT /users/update/:id: 403 si no es tu propio usuario', async () => {
        const res = mockRes();
        await usersUpdate(req('u1', { id: 'u2' }), res);
        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('DELETE /users/delete/:id: 403 si no es tu propio usuario', async () => {
        const res = mockRes();
        await deleteUser(req('u1', { id: 'u2' }), res);
        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('DELETE /users/delete_contact: 403 si no son tus contactos', async () => {
        const res = mockRes();
        await deleteContact(req('u1', { user_id: 'u2', contact_id: 'c1' }), res);
        expect(res.status).toHaveBeenCalledWith(403);
    });
});
