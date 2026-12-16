const { response } = require('express');
const bcryptjs = require('bcryptjs');

const User = require('../models/user.js');

const { jwtGenerate } = require('../helpers/jwt_generate.js');
const { issueRefreshToken, findValidRefreshToken, revokeRefreshToken } = require('../helpers/refresh_token.js');

// Login: valida credenciales y devuelve { user, accessToken, refreshToken }
const login = async (req, res = response, next) => {

    try {

        const { email, password } = req.body;

        // Buscar usuario por email
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({
                error: 'Usuario / Password no son correctos - correo'
            });
        }

        // Verificar la contraseña
        const validPassword = bcryptjs.compareSync(password, user.password);
        if (!validPassword) {
            return res.status(400).json({
                error: 'Usuario / Password no son correctos - password'
            });
        }

        // Emitir par de tokens
        const accessToken = await jwtGenerate(user._id);
        const refreshToken = await issueRefreshToken(user._id);

        res.json({
            user,
            accessToken,
            refreshToken
        });

    } catch (error) {
        next(error);
    }

};

// Refresh: valida el refresh token, lo ROTA (invalida el usado y emite otro) y
// devuelve un nuevo par { accessToken, refreshToken }.
const refresh = async (req, res = response, next) => {

    try {

        const { refreshToken } = req.body;

        const doc = await findValidRefreshToken(refreshToken);
        if (!doc) {
            return res.status(401).json({
                error: 'Refresh token inválido o caducado'
            });
        }

        // Rotación: invalida el refresh usado y emite uno nuevo.
        await revokeRefreshToken(refreshToken);
        const accessToken = await jwtGenerate(doc.user_id);
        const newRefreshToken = await issueRefreshToken(doc.user_id);

        res.json({
            accessToken,
            refreshToken: newRefreshToken
        });

    } catch (error) {
        next(error);
    }

};

// Logout: revoca el refresh token indicado (cierra esa sesión).
const logout = async (req, res = response, next) => {

    try {
        const { refreshToken } = req.body;
        await revokeRefreshToken(refreshToken);
        res.json({ msg: 'Sesión cerrada' });
    } catch (error) {
        next(error);
    }

};

// Renovar access token con uno aún válido (compatibilidad). El flujo principal
// de renovación es POST /api/auth/refresh.
const tokenRenew = async (req, res = response, next) => {

    const { user } = req;
    const accessToken = await jwtGenerate(user.id);

    res.json({
        user,
        accessToken
    });
};

module.exports = {
    login,
    refresh,
    logout,
    tokenRenew
};
