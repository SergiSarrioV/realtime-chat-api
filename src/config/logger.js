const { createLogger, format, transports } = require('winston');

const logger = createLogger({
    level: 'info', // Puedes cambiar a "debug", "warn", "error"
    format: format.combine(
        format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        format.errors({ stack: true }), // si se loguea un Error, incluye su stack
        format.splat(),
        format.printf(({ timestamp, level, message, stack }) =>
            `${timestamp} [${level.toUpperCase()}]: ${stack || message}`)
    ),
    transports: [
        new transports.Console(), // Muestra logs en la terminal
        new transports.File({ filename: 'logs/error.log', level: 'error' }), // Guarda errores en logs/error.log
        new transports.File({ filename: 'logs/combined.log' }) // Guarda todos los logs en logs/combined.log
    ]
});

module.exports = logger;

