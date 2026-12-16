const { response, request } = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/user.js');
const logger = require('../config/logger');

// Middleware para validar el JWT usando "Authorization: Bearer <token>"
const validate_jwt = async (req = request, res = response, next) => {

    // Tomar la cabecera "Authorization"
    const authHeader = req.header('Authorization');
    
    // Validar que la cabecera exista
    if (!authHeader) {
        return res.status(401).json({
            msg: 'No hay token en la petición (cabecera Authorization ausente)'
        });
    }

    // Separar "Bearer" del token real
    const [bearer, token] = authHeader.split(' ');

    // Verificar que el formato sea "Bearer <token>"
    if (bearer !== 'Bearer' || !token) {
        return res.status(401).json({
            msg: 'Formato de token inválido, use: Authorization: Bearer <token>'
        });
    }

    try {
        // Verificar el token con la clave secreta
        const { uid } = jwt.verify(token, process.env.SECRETORPRIVATEKEY);

        // Buscar al usuario correspondiente en la base de datos
        const user = await User.findById(uid);
        if (!user) {
            return res.status(401).json({
                msg: 'Token no válido - el usuario no existe en la DB'
            });
        }

        // Asignar el usuario a la request para uso posterior en los controladores
        req.user = user;
        next();

    } catch (error) {
        logger.error(error);
        return res.status(401).json({
            msg: 'Token no válido'
        });
    }
};

module.exports = {
    validate_jwt
};
