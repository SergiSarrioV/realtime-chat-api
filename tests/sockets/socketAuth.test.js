const { canAccessRoom } = require('../../src/sockets/socketAuth');

describe('canAccessRoom (aislamiento de sala en la capa de sockets, S7)', () => {

    const group = (over = {}) => ({
        company_id: 'c1',
        members: [{ user_id: 'u1', role: 'member', blocked: false }],
        ...over
    });

    test('false si no hay sala', () => {
        expect(canAccessRoom(null, 'u1', 'c1')).toBe(false);
    });

    test('false si el socket no tiene companyId (usuario sin empresa)', () => {
        expect(canAccessRoom(group(), 'u1', null)).toBe(false);
    });

    test('false si la sala es de otra empresa (tenant)', () => {
        expect(canAccessRoom(group({ company_id: 'otra' }), 'u1', 'c1')).toBe(false);
    });

    test('false si el usuario no es miembro de la sala', () => {
        expect(canAccessRoom(group(), 'ghost', 'c1')).toBe(false);
    });

    test('false si el miembro está bloqueado (S6)', () => {
        expect(canAccessRoom(group({ members: [{ user_id: 'u1', blocked: true }] }), 'u1', 'c1')).toBe(false);
    });

    test('true si es miembro no bloqueado de una sala de su empresa', () => {
        expect(canAccessRoom(group(), 'u1', 'c1')).toBe(true);
    });
});
