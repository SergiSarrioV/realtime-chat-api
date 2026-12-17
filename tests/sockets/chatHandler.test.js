const mockSave = jest.fn().mockResolvedValue();
jest.mock('../../src/models/message', () => {
    const Message = jest.fn((doc) => ({ ...doc, _id: 'm1', save: mockSave }));
    Message.findByIdAndUpdate = jest.fn().mockResolvedValue();
    return Message;
});
jest.mock('../../src/models/group', () => ({ findById: jest.fn() }));
jest.mock('../../src/config/rabbitmq', () => ({ getChannel: jest.fn() }));

const Message = require('../../src/models/message');
const { getChannel } = require('../../src/config/rabbitmq');
const chatHandler = require('../../src/sockets/socketHandlers/chatHandler');

const mockIo = () => {
    const roomEmit = jest.fn();
    return { to: jest.fn().mockReturnValue({ emit: roomEmit }), roomEmit };
};

describe('chatHandler — mensajes privados', () => {
    test('usa el usuario del token como remitente e ignora el `sender` del payload', async () => {
        const socket = { userId: 'u1', emit: jest.fn() };
        const io = mockIo();

        await chatHandler.handlePrivateMessage(
            socket, io, { sender: 'victima', receiver: 'u2', message: 'hola' }, { u2: 's2' }
        );

        expect(Message).toHaveBeenCalledWith(expect.objectContaining({ sender_id: 'u1', receiver_id: 'u2' }));
        expect(io.to).toHaveBeenCalledWith('s2');
        expect(io.roomEmit).toHaveBeenCalledWith('privateMessage',
            expect.objectContaining({ sender: 'u1', receiver: 'u2', message: 'hola' }));
        expect(socket.emit).toHaveBeenCalledWith('messageSent', { success: true, messageId: 'm1' });
    });

    test('el mensaje encolado para un usuario offline también lleva el remitente del token', async () => {
        const channel = { assertQueue: jest.fn(), sendToQueue: jest.fn() };
        getChannel.mockReturnValue(channel);
        const socket = { userId: 'u1', emit: jest.fn() };

        await chatHandler.handlePrivateMessage(
            socket, mockIo(), { sender: 'victima', receiver: 'u2', message: 'hola' }, {}
        );

        const queued = JSON.parse(channel.sendToQueue.mock.calls[0][1].toString());
        expect(queued).toMatchObject({ sender_id: 'u1', receiver_id: 'u2', content: 'hola' });
    });

    test('sin destinatario -> messageSent con error y no guarda nada', async () => {
        const socket = { userId: 'u1', emit: jest.fn() };

        await chatHandler.handlePrivateMessage(socket, mockIo(), { message: 'hola' }, {});

        expect(mockSave).not.toHaveBeenCalled();
        expect(socket.emit).toHaveBeenCalledWith('messageSent', expect.objectContaining({ success: false }));
    });
});
