const logger = require('../config/logger');

// 404 para rutas no montadas.
const notFoundHandler = (req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
};

// Manejador central de errores: registra con Winston y responde de forma consistente.
// Los controladores pueden delegar aquí con next(error) en lugar de repetir try/catch.
// El 4º parámetro `next` es obligatorio para que Express lo trate como error handler.
const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
    logger.error(`${req.method} ${req.originalUrl} :: ${err.stack || err.message || err}`);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.publicMessage || 'Error en el servidor' });
};

module.exports = { notFoundHandler, errorHandler };
