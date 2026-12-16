const notificationHandler = require('./socketHandlers/notificationHandler');

module.exports = (socket, io) => {
    socket.on('sendNotification', (data) => 
notificationHandler.handleNotification(socket, io, data));
};

