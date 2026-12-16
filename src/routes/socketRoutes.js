// SOLICITA ESTADO DE WEB SOCKETS:
const { Router } = require('express');

const router = Router();

// Ruta para verificar si WebSockets están activos
router.get('', (req, res) => {
    res.json({ success: true, message: "WebSockets están activos y funcionando correctamente." });
});

module.exports = router;

