// routes/reservaRoutes.js
const express = require('express');
const router = express.Router();
const ReservaController = require('../controllers/reservaController');
const authMiddleware = require('../middlewares/authMiddleware');
const FeedbackStrikeController = require('../controllers/feedbackStrikeController');

// Consultas
router.get('/', ReservaController.listarTodasReservas); // Lista geral para você ver todas as reservas
router.get('/cronograma', ReservaController.obterCronogramaDiario);
router.get('/disponibilidade', ReservaController.listarDisponibilidade);
router.get('/cronograma-periodo', ReservaController.obterCronogramaPeriodo);
router.get('/pendentes-feedback', authMiddleware, FeedbackStrikeController.listarPendentesFeedback);
router.post('/:id/feedback', authMiddleware, FeedbackStrikeController.enviarFeedback);
// Ações protegidas (exigem login / token JWT)
router.post('/', authMiddleware, ReservaController.criarReserva);
router.put('/:id', authMiddleware, ReservaController.atualizarReserva);
router.patch('/:id/cancelar', authMiddleware, ReservaController.cancelarReserva);
router.delete('/:id', authMiddleware, ReservaController.deletarReserva);

module.exports = router;