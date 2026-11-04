// routes/reservaRoutes.js
const express = require('express');
const router = express.Router();
const ReservaController = require('../controllers/reservaController');
const authMiddleware = require('../middlewares/authMiddleware');

// Consultas
router.get('/', ReservaController.listarTodasReservas); // Lista geral para você ver todas as reservas
router.get('/cronograma', ReservaController.obterCronogramaDiario);
router.get('/disponibilidade', ReservaController.listarDisponibilidade);

// Ações protegidas (exigem login / token JWT)
router.post('/', authMiddleware, ReservaController.criarReserva);
router.put('/:id', authMiddleware, ReservaController.atualizarReserva);
router.patch('/:id/cancelar', authMiddleware, ReservaController.cancelarReserva);
router.delete('/:id', authMiddleware, ReservaController.deletarReserva);

module.exports = router;