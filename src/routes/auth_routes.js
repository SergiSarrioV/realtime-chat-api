const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator, validate_jwt } = require('../middlewares/index_middlewares.js');
const { authLimiter } = require('../middlewares/rate_limit');

// Controllers
const { login, refresh, logout, tokenRenew } = require('../controllers/auth_controller');

const router = Router();

// Login: devuelve { user, accessToken, refreshToken }
router.post('/login', [
    authLimiter,
    check('email', 'Mail is required').isEmail(),
    check('password', 'Password is required. Minimum 6 caracters').isLength({ min: 6 }),
    field_validator
], login);

// Refresh: rota el refresh token y devuelve un nuevo par de tokens
router.post('/refresh', [
    authLimiter,
    check('refreshToken', 'refreshToken is required').not().isEmpty(),
    field_validator
], refresh);

// Logout: revoca el refresh token (cierra esa sesión)
router.post('/logout', [
    check('refreshToken', 'refreshToken is required').not().isEmpty(),
    field_validator
], logout);

// Renovar access token con uno aún válido (compatibilidad)
router.get('/', validate_jwt, tokenRenew);

module.exports = router;
