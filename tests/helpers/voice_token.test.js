const jwt = require('jsonwebtoken');
const { voiceConfigured, generateVoiceToken } = require('../../src/helpers/voice_token');

// El SDK de LiveKit firma HS256 con el API secret: el token se puede verificar
// offline con jsonwebtoken, sin cuenta ni red (spike PTT, ADR-008).
describe('voice_token helper (spike PTT)', () => {
    const OLD_ENV = process.env;

    beforeEach(() => {
        process.env = { ...OLD_ENV };
        delete process.env.LIVEKIT_URL;
        delete process.env.LIVEKIT_API_KEY;
        delete process.env.LIVEKIT_API_SECRET;
        delete process.env.LIVEKIT_TOKEN_TTL;
    });

    afterAll(() => {
        process.env = OLD_ENV;
    });

    const configure = () => {
        process.env.LIVEKIT_URL = 'wss://test.livekit.cloud';
        process.env.LIVEKIT_API_KEY = 'lk_api_key';
        process.env.LIVEKIT_API_SECRET = 'lk_api_secret_de_prueba';
    };

    describe('voiceConfigured', () => {
        test('false sin variables de entorno', () => {
            expect(voiceConfigured()).toBe(false);
        });

        test('false si falta cualquiera de las 3 variables', () => {
            configure();
            delete process.env.LIVEKIT_API_SECRET;
            expect(voiceConfigured()).toBe(false);
        });

        test('true con LIVEKIT_URL + API_KEY + API_SECRET', () => {
            configure();
            expect(voiceConfigured()).toBe(true);
        });
    });

    describe('generateVoiceToken', () => {
        test('firma con el API secret y lleva identity, sala y grants de la sala', async () => {
            configure();
            const token = await generateVoiceToken({ userId: 'u1', roomId: 'sala1' });

            const payload = jwt.verify(token, process.env.LIVEKIT_API_SECRET);
            expect(payload.sub).toBe('u1');                 // identity = userId
            expect(payload.iss).toBe('lk_api_key');         // emisor = API key
            expect(payload.video).toMatchObject({
                roomJoin: true,
                room: 'sala1',
                canPublish: true,
                canSubscribe: true
            });
        });

        test('TTL por defecto 15m (exp - nbf = 900s)', async () => {
            configure();
            const token = await generateVoiceToken({ userId: 'u1', roomId: 'sala1' });
            const payload = jwt.decode(token);
            expect(payload.exp - payload.nbf).toBe(15 * 60);
        });

        test('TTL configurable con LIVEKIT_TOKEN_TTL', async () => {
            configure();
            process.env.LIVEKIT_TOKEN_TTL = '1m';
            const token = await generateVoiceToken({ userId: 'u1', roomId: 'sala1' });
            const payload = jwt.decode(token);
            expect(payload.exp - payload.nbf).toBe(60);
        });

        test('convierte a String los ids (acepta ObjectIds)', async () => {
            configure();
            const oid = { toString: () => 'abc123' };
            const token = await generateVoiceToken({ userId: oid, roomId: oid });
            const payload = jwt.decode(token);
            expect(payload.sub).toBe('abc123');
            expect(payload.video.room).toBe('abc123');
        });
    });
});
