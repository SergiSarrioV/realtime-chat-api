jest.mock('../../src/models/group', () => ({ findById: jest.fn() }));

const Group = require('../../src/models/group');
const floorControl = require('../../src/sockets/floorControl');
const floorHandler = require('../../src/sockets/socketHandlers/floorHandler');

// Mocks mínimos de socket/io: capturan emits directos y a rooms.
const mockSocket = (userId = 'u1', companyId = 'c1', id = 's1') => {
    const roomEmit = jest.fn();
    return {
        id,
        userId,
        companyId,
        connected: true,
        emit: jest.fn(),
        to: jest.fn().mockReturnValue({ emit: roomEmit }),
        roomEmit
    };
};

const mockIo = () => {
    const roomEmit = jest.fn();
    return { to: jest.fn().mockReturnValue({ emit: roomEmit }), roomEmit };
};

// Sala del mismo tenant con u1 como miembro no bloqueado.
const salaDeU1 = () => ({ company_id: 'c1', members: [{ user_id: 'u1', blocked: false }] });

describe('floorHandler — floor control PTT por sockets (spike ADR-008)', () => {

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
        floorControl._reset();
        Group.findById.mockResolvedValue(salaDeU1());
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe('handleRequestFloor', () => {
        test('sala de OTRA empresa -> floorDenied (no autorizado), sin conceder', async () => {
            Group.findById.mockResolvedValue({ company_id: 'c2', members: [{ user_id: 'u1' }] });
            const socket = mockSocket();

            await floorHandler.handleRequestFloor(socket, mockIo(), { groupId: 'sala1' });

            expect(socket.emit).toHaveBeenCalledWith('floorDenied',
                expect.objectContaining({ reason: 'No autorizado en esta sala' }));
            expect(floorControl.getFloor('sala1')).toBeNull();
        });

        test('miembro BLOQUEADO -> floorDenied (el bloqueo de S6 aplica al PTT)', async () => {
            Group.findById.mockResolvedValue({ company_id: 'c1', members: [{ user_id: 'u1', blocked: true }] });
            const socket = mockSocket();

            await floorHandler.handleRequestFloor(socket, mockIo(), { groupId: 'sala1' });

            expect(socket.emit).toHaveBeenCalledWith('floorDenied', expect.anything());
        });

        test('sala libre -> floorGranted al solicitante y floorTaken al resto de la sala', async () => {
            const socket = mockSocket();

            await floorHandler.handleRequestFloor(socket, mockIo(), { groupId: 'sala1' });

            expect(socket.emit).toHaveBeenCalledWith('floorGranted', { groupId: 'sala1' });
            expect(socket.to).toHaveBeenCalledWith('sala1');
            expect(socket.roomEmit).toHaveBeenCalledWith('floorTaken', { groupId: 'sala1', holder: 'u1' });
        });

        test('sala ocupada por otro -> floorDenied con el holder', async () => {
            floorControl.requestFloor('sala1', 'u2', 's2');
            const socket = mockSocket();

            await floorHandler.handleRequestFloor(socket, mockIo(), { groupId: 'sala1' });

            expect(socket.emit).toHaveBeenCalledWith('floorDenied',
                expect.objectContaining({ reason: 'Canal ocupado', holder: 'u2' }));
        });

        test('regresión: si el socket desconectó durante la consulta a BD, NO se concede', async () => {
            const socket = mockSocket();
            socket.connected = false;

            await floorHandler.handleRequestFloor(socket, mockIo(), { groupId: 'sala1' });

            expect(floorControl.getFloor('sala1')).toBeNull();
            expect(socket.emit).not.toHaveBeenCalledWith('floorGranted', expect.anything());
        });

        test('revocación automática al agotar el tiempo máximo de palabra', async () => {
            const socket = mockSocket();
            const io = mockIo();

            await floorHandler.handleRequestFloor(socket, io, { groupId: 'sala1' });
            jest.advanceTimersByTime(30000); // FLOOR_MAX_HOLD_MS por defecto

            expect(socket.emit).toHaveBeenCalledWith('floorRevoked',
                expect.objectContaining({ groupId: 'sala1' }));
            expect(io.to).toHaveBeenCalledWith('sala1');
            expect(io.roomEmit).toHaveBeenCalledWith('floorIdle', { groupId: 'sala1' });
            expect(floorControl.getFloor('sala1')).toBeNull();
        });

        test('error de BD -> floorDenied de error (no revienta el socket)', async () => {
            Group.findById.mockRejectedValue(new Error('boom'));
            const socket = mockSocket();

            await floorHandler.handleRequestFloor(socket, mockIo(), { groupId: 'sala1' });

            expect(socket.emit).toHaveBeenCalledWith('floorDenied',
                expect.objectContaining({ reason: 'Error al solicitar la palabra' }));
        });
    });

    describe('handleReleaseFloor', () => {
        test('el poseedor suelta la palabra -> floorIdle a toda la sala', async () => {
            const socket = mockSocket();
            const io = mockIo();
            await floorHandler.handleRequestFloor(socket, io, { groupId: 'sala1' });

            floorHandler.handleReleaseFloor(socket, io, { groupId: 'sala1' });

            expect(io.roomEmit).toHaveBeenCalledWith('floorIdle', { groupId: 'sala1' });
            expect(floorControl.getFloor('sala1')).toBeNull();
        });

        test('quien NO tiene la palabra no puede soltarla (ni emite nada)', () => {
            floorControl.requestFloor('sala1', 'u2', 's2');
            const io = mockIo();

            floorHandler.handleReleaseFloor(mockSocket('u1'), io, { groupId: 'sala1' });

            expect(io.roomEmit).not.toHaveBeenCalled();
            expect(floorControl.getFloor('sala1').holder).toBe('u2');
        });

        test('payload sin groupId -> no hace nada (no lanza)', () => {
            const io = mockIo();
            expect(() => floorHandler.handleReleaseFloor(mockSocket(), io)).not.toThrow();
            expect(io.roomEmit).not.toHaveBeenCalled();
        });
    });

    describe('handleDisconnect', () => {
        test('libera los floors de ESE socket y avisa a las salas', async () => {
            const socket = mockSocket();
            const io = mockIo();
            await floorHandler.handleRequestFloor(socket, io, { groupId: 'sala1' });

            floorHandler.handleDisconnect(socket, io);

            expect(io.roomEmit).toHaveBeenCalledWith('floorIdle', { groupId: 'sala1' });
            expect(floorControl.getFloor('sala1')).toBeNull();
        });

        test('regresión: el disconnect de OTRA conexión del mismo usuario no le quita la palabra', async () => {
            // u1 habla desde s1; su pestaña/conexión vieja s0 desconecta después.
            const socketActivo = mockSocket('u1', 'c1', 's1');
            const socketViejo = mockSocket('u1', 'c1', 's0');
            const io = mockIo();
            await floorHandler.handleRequestFloor(socketActivo, io, { groupId: 'sala1' });

            floorHandler.handleDisconnect(socketViejo, io);

            expect(io.roomEmit).not.toHaveBeenCalledWith('floorIdle', { groupId: 'sala1' });
            expect(floorControl.getFloor('sala1')).toMatchObject({ holder: 'u1', socketId: 's1' });
        });
    });
});
