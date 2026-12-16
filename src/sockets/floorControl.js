// Estado del floor control PTT (spike ADR-008): quién tiene la palabra en cada
// sala. Medio dúplex (patrón MCPTT): un único hablante por sala a la vez.
// EN MEMORIA por instancia (misma limitación que connectedUsers, DT-09): válido
// en single-instance; con >1 instancia haría falta compartirlo (p.ej. Redis).
// Módulo PURO respecto a sockets/BD para poder testearlo aislado; los timers de
// tiempo máximo de palabra viven en el handler (floorHandler), no aquí.

const floors = {}; // roomId -> { holder: userId, socketId, since: timestamp }

// Floor actual de una sala, o null si está libre.
const getFloor = (roomId) => floors[roomId] || null;

// Solicita la palabra. Concede si la sala está libre o si el solicitante ya la
// tiene (re-pulsación o re-adquisición tras reconectar: renueva turno y socket).
// Devuelve { granted } o { granted: false, holder } con quién la tiene.
// Se guarda el socketId además del userId: el mismo usuario puede tener varias
// conexiones (2ª pestaña, reconexión) y solo el socket que POSEE el floor debe
// poder soltarlo al desconectar.
const requestFloor = (roomId, userId, socketId) => {
    const current = floors[roomId];
    if (current && current.holder !== userId) {
        return { granted: false, holder: current.holder };
    }
    floors[roomId] = { holder: userId, socketId, since: Date.now() };
    return { granted: true };
};

// Libera la palabra SOLO si la tiene userId (nadie suelta el floor de otro).
// Devuelve true si se liberó.
const releaseFloor = (roomId, userId) => {
    const current = floors[roomId];
    if (!current || current.holder !== userId) return false;
    delete floors[roomId];
    return true;
};

// Libera todos los floors de un SOCKET concreto (al desconectar: que un cliente
// caído no deje una sala muda). Se filtra por socketId y no por userId: si el
// usuario re-adquirió el floor desde una conexión nueva (reconexión) o habla por
// otro socket, el disconnect tardío del socket viejo NO debe quitarle la palabra.
// Devuelve los roomIds liberados.
const releaseAllFloorsBySocket = (socketId) => {
    const released = [];
    for (const roomId of Object.keys(floors)) {
        if (floors[roomId].socketId === socketId) {
            delete floors[roomId];
            released.push(roomId);
        }
    }
    return released;
};

// SOLO para tests: vacía el estado.
const _reset = () => {
    for (const roomId of Object.keys(floors)) delete floors[roomId];
};

module.exports = { getFloor, requestFloor, releaseFloor, releaseAllFloorsBySocket, _reset };
