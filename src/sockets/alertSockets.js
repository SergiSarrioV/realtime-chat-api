const alertHandler = require('./socketHandlers/alertHandler');

module.exports = (socket, io) => {
    socket.on('sendAlert', (data) => alertHandler.handleAlert(socket, io, data));
};

