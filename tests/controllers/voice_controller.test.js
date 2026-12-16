// Se mockea el helper (la firma real se cubre en tests/helpers/voice_token.test.js);
// canAccessRoom se usa REAL (función pura) porque es la regla que este endpoint
// añade sobre requireRoomMembership: miembro NO bloqueado, como en sockets (S7).
jest.mock('../../src/helpers/voice_token', () => ({
    voiceConfigured: jest.fn(),
    generateVoiceToken: jest.fn()
}));

const { voiceConfigured, generateVoiceToken } = require('../../src/helpers/voice_token');
const { voiceTokenPost } = require('../../src/controllers/voice_controller');

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

// req tal y como lo deja la cadena validate_jwt + requireRoomMembership():
// req.user cargado y req.room inyectada (sala del MISMO tenant, ya validado).
const baseReq = () => ({
    user: { id: 'u1', company_id: 'c1' },
    room: { _id: 'sala1', company_id: 'c1', members: [{ user_id: 'u1', blocked: false }] }
});

describe('voice_controller — POST /api/rooms/:roomId/voice-token (spike PTT)', () => {

    beforeEach(() => {
        jest.clearAllMocks();
        voiceConfigured.mockReturnValue(true);
        generateVoiceToken.mockResolvedValue('lk-token');
        process.env.LIVEKIT_URL = 'wss://test.livekit.cloud';
    });

    afterAll(() => {
        delete process.env.LIVEKIT_URL;
    });

    test('503 si el servicio de voz no está configurado', async () => {
        voiceConfigured.mockReturnValue(false);
        const res = mockRes();

        await voiceTokenPost(baseReq(), res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(503);
        expect(generateVoiceToken).not.toHaveBeenCalled();
    });

    test('403 si el miembro está BLOQUEADO (el middleware no comprueba blocked; canAccessRoom sí)', async () => {
        const req = baseReq();
        req.room.members[0].blocked = true;
        const res = mockRes();

        await voiceTokenPost(req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(403);
        expect(generateVoiceToken).not.toHaveBeenCalled();
    });

    test('403 si el usuario no figura en members (regla más estricta que el middleware con admin_id)', async () => {
        const req = baseReq();
        req.room.members = [];
        const res = mockRes();

        await voiceTokenPost(req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('miembro no bloqueado -> 200 con { token, url, room }', async () => {
        const res = mockRes();

        await voiceTokenPost(baseReq(), res, jest.fn());

        expect(generateVoiceToken).toHaveBeenCalledWith({ userId: 'u1', roomId: 'sala1' });
        expect(res.json).toHaveBeenCalledWith({
            token: 'lk-token',
            url: 'wss://test.livekit.cloud',
            room: 'sala1'
        });
    });

    test('delega en next(error) si el helper falla', async () => {
        generateVoiceToken.mockRejectedValue(new Error('boom'));
        const next = jest.fn();

        await voiceTokenPost(baseReq(), mockRes(), next);

        expect(next).toHaveBeenCalledWith(expect.any(Error));
    });
});
