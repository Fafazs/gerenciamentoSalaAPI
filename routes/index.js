// routes/index.js
const express = require('express');
const router = express.Router();

const authRoutes = require('./rotaAuth');
const salaRoutes = require('./salaRoutes');
const reservaRoutes = require('./reservaRoutes');

router.use('/auth', authRoutes);
router.use('/salas', salaRoutes);
router.use('/reservas', reservaRoutes);

module.exports = router;