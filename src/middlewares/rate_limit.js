const rateLimit = require('express-rate-limit');

// Ventana común de 15 minutos para todos los limitadores.
const WINDOW_MS = 15 * 60 * 1000;

// Limitador ESTRICTO para autenticación (login y registro): frena la fuerza
// bruta y la enumeración de cuentas. Aplícalo en las rutas de login/registro.
const authLimiter = rateLimit({
    windowMs: WINDOW_MS,
    max: 10, // 10 intentos por IP y ventana
    standardHeaders: true,
    legacyHeaders: false,
    message: { msg: 'Demasiados intentos de autenticación. Inténtalo más tarde.' },
});

// Limitador GENERAL para el resto de la API.
const apiLimiter = rateLimit({
    windowMs: WINDOW_MS,
    max: 300, // 300 peticiones por IP y ventana
    standardHeaders: true,
    legacyHeaders: false,
    message: { msg: 'Demasiadas peticiones. Inténtalo más tarde.' },
});

module.exports = { authLimiter, apiLimiter };
