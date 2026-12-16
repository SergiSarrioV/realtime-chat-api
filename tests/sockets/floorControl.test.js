const floorControl = require('../../src/sockets/floorControl');

// Máquina de estados del floor control PTT (medio dúplex, spike ADR-008).
describe('floorControl — estado del turno de palabra', () => {

    beforeEach(() => {
        floorControl._reset();
    });

    test('sala libre -> concede el floor (y registra holder + socket)', () => {
        expect(floorControl.requestFloor('sala1', 'u1', 's1')).toEqual({ granted: true });
        expect(floorControl.getFloor('sala1')).toMatchObject({ holder: 'u1', socketId: 's1' });
    });

    test('sala ocupada por OTRO -> deniega e indica quién habla', () => {
        floorControl.requestFloor('sala1', 'u1', 's1');
        expect(floorControl.requestFloor('sala1', 'u2', 's2')).toEqual({ granted: false, holder: 'u1' });
        expect(floorControl.getFloor('sala1').holder).toBe('u1');
    });

    test('re-pulsación del MISMO poseedor -> renueva la concesión (y el socket)', () => {
        floorControl.requestFloor('sala1', 'u1', 's1');
        expect(floorControl.requestFloor('sala1', 'u1', 's2')).toEqual({ granted: true });
        expect(floorControl.getFloor('sala1').socketId).toBe('s2');
    });

    test('salas independientes: el floor de una no bloquea otra', () => {
        floorControl.requestFloor('sala1', 'u1', 's1');
        expect(floorControl.requestFloor('sala2', 'u2', 's2')).toEqual({ granted: true });
    });

    test('solo el poseedor puede liberar el floor', () => {
        floorControl.requestFloor('sala1', 'u1', 's1');

        expect(floorControl.releaseFloor('sala1', 'u2')).toBe(false);
        expect(floorControl.getFloor('sala1').holder).toBe('u1');

        expect(floorControl.releaseFloor('sala1', 'u1')).toBe(true);
        expect(floorControl.getFloor('sala1')).toBeNull();
    });

    test('liberar una sala libre no hace nada', () => {
        expect(floorControl.releaseFloor('sala1', 'u1')).toBe(false);
    });

    test('releaseAllFloorsBySocket libera las salas de ESE socket (desconexión)', () => {
        floorControl.requestFloor('sala1', 'u1', 's1');
        floorControl.requestFloor('sala2', 'u1', 's1');
        floorControl.requestFloor('sala3', 'u2', 's3');

        const released = floorControl.releaseAllFloorsBySocket('s1');

        expect(released.sort()).toEqual(['sala1', 'sala2']);
        expect(floorControl.getFloor('sala1')).toBeNull();
        expect(floorControl.getFloor('sala3').holder).toBe('u2');
    });

    test('regresión: el disconnect de un socket VIEJO no roba el floor re-adquirido por el mismo usuario', () => {
        // u1 tenía el floor desde s1, reconecta y lo re-adquiere desde s2;
        // el disconnect tardío de s1 no debe soltar el floor de s2.
        floorControl.requestFloor('sala1', 'u1', 's1');
        floorControl.requestFloor('sala1', 'u1', 's2');

        expect(floorControl.releaseAllFloorsBySocket('s1')).toEqual([]);
        expect(floorControl.getFloor('sala1')).toMatchObject({ holder: 'u1', socketId: 's2' });
    });
});
