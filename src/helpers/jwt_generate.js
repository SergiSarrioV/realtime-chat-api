const jwt = require('jsonwebtoken');
const logger = require('../config/logger');

// Genera un ACCESS TOKEN de vida corta (JWT con payload { uid }).
// TTL configurable con ACCESS_TOKEN_TTL (formato de jsonwebtoken: '15m', '1h', ...);
// por defecto 15 minutos.
const jwtGenerate = (uid = '') => {

    return new Promise((resolve, reject) => {

        const payload = { uid };

        jwt.sign(payload, process.env.SECRETORPRIVATEKEY, {
            expiresIn: process.env.ACCESS_TOKEN_TTL || '15m'
        }, (err, token) => {

            if (err) {
                logger.error(err);
                reject('No se pudo generar el token');
            } else {
                resolve(token);
            }
        });

    });
};

module.exports = {
    jwtGenerate
};
