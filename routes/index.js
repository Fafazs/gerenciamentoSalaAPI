// routes/index.js
const express = require('express');
const router = express.Router();

const googleRoutes = require('./googleRoutes');
const authRoutes = require('./rotaAuth');
const salaRoutes = require('./salaRoutes');
const reservaRoutes = require('./reservaRoutes');
const strikeRoutes = require('./strikeRoutes');

router.use('/strikes', strikeRoutes);
router.use('/auth', authRoutes);
router.use('/salas', salaRoutes);
router.use('/reservas', reservaRoutes);
router.use('/google', googleRoutes);
module.exports = router;