const amqp = require('amqplib/callback_api');
const logger = require('./logger');

let channel = null;

// URL de conexión a RabbitMQ (configurable por entorno; por defecto, local para desarrollo)
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';

function connect() {
    // Conectar a RabbitMQ
    amqp.connect(RABBITMQ_URL, (err, conn) => {
        if (err) {
            logger.error(`Error al conectar con RabbitMQ: ${err.message || err}`);
            // Intentar reconectar después de un tiempo
            setTimeout(() => {
                logger.info('Intentando reconectar con RabbitMQ...');
                connect();
            }, 5000);
            return;
        }
        
        logger.info('Conectado a RabbitMQ');
        
        // Crear canal
        conn.createChannel((err, ch) => {
            if (err) {
                logger.error(`Error al crear canal en RabbitMQ: ${err.message || err}`);
                return;
            }
            
            channel = ch;
            logger.info('Canal de RabbitMQ creado');
            
            // Asegurar que la cola existe
            ch.assertQueue('offlineMessages', { 
                durable: true // La cola persistirá si el servidor se reinicia
            });
            
            // Manejar cierre de conexión
            conn.on('close', () => {
                logger.info('Conexión con RabbitMQ cerrada. Intentando reconectar...');
                channel = null;
                setTimeout(() => connect(), 5000);
            });
        });
    });
}

// Iniciar conexión (salvo en tests, para no abrir conexiones ni timers de reconexión)
if (process.env.NODE_ENV !== 'test') {
    connect();
}

// Función para obtener el canal
const getChannel = () => {
    if (!channel) {
        logger.warn('Canal de RabbitMQ no disponible');
    }
    return channel;
};

module.exports = {
    getChannel
};