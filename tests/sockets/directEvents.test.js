jest.mock('../../src/models/user', () => ({ findById: jest.fn() }));

const User = require('../../src/models/user');
const { handleAlert } = require('../../src/sockets/socketHandlers/alertHandler');
const { handleNotification } = require('../../src/sockets/socketHandlers/notificationHandler');

const mockSocket = (companyId = 'c1') => ({ userId: 'u1', companyId, emit: jest.fn() });
const mockIo = () => {
    const roomEmit = jest.fn();
    return { to: jest.fn().mockReturnValue({ emit: roomEmit }), roomEmit };
};
const destinatario = (doc) => User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(doc) });

describe.each([
    ['sendAlert', handleAlert, 'receiveAlert', { alertType: 'warning', level: 'red' }],
    ['sendNotification', handleNotification, 'receiveNotification', { title: 'Aviso', message: 'hola' }]
])('%s — aislamiento por empresa', (_name, handler, event, payload) => {
    test('destinatario de la misma empresa -> se entrega', async () => {
        destinatario({ company_id: 'c1' });
        const io = mockIo();

        await handler(mockSocket(), io, { userId: 'u2', ...payload });

        expect(io.to).toHaveBeenCalledWith('u2');
        expect(io.roomEmit).toHaveBeenCalledWith(event, payload);
    });

    test.each([
        ['de otra empresa', { company_id: 'c2' }],
        ['sin empresa', { company_id: null }],
        ['inexistente', null]
    ])('destinatario %s -> rechazado', async (_caso, doc) => {
        destinatario(doc);
        const socket = mockSocket();
        const io = mockIo();

        await handler(socket, io, { userId: 'u2', ...payload });

        expect(io.to).not.toHaveBeenCalled();
        expect(socket.emit).toHaveBeenCalledWith('error', expect.anything());
    });

    test('emisor sin empresa -> rechazado', async () => {
        destinatario({ company_id: null });
        const io = mockIo();

        await handler(mockSocket(null), io, { userId: 'u2', ...payload });

        expect(io.to).not.toHaveBeenCalled();
    });

    test('userId que no es texto -> rechazado sin consultar la BD', async () => {
        const io = mockIo();

        await handler(mockSocket(), io, { userId: ['u2', 'company:c2'], ...payload });

        expect(User.findById).not.toHaveBeenCalled();
        expect(io.to).not.toHaveBeenCalled();
    });

    test('payload ausente -> error controlado, sin tumbar el proceso', async () => {
        const socket = mockSocket();

        await handler(socket, mockIo(), undefined);

        expect(socket.emit).toHaveBeenCalledWith('error', expect.anything());
    });
});
