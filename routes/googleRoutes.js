// routes/googleRoutes.js
const express = require('express');
const router = express.Router();
const GoogleController = require('../controllers/googleController');
const authMiddleware = require('../middlewares/authMiddleware');

router.get('/auth-url', authMiddleware, GoogleController.obterAuthUrl);
router.get('/callback', GoogleController.callback);
router.delete('/desconectar', authMiddleware, GoogleController.desconectar);

module.exports = router;