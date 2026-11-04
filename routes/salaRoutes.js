// routes/salaRoutes.js
const express = require('express');
const router = express.Router();
const SalaController = require('../controllers/salaController');
const authMiddleware = require('../middlewares/authMiddleware');

// Rota pública ou protegida (você pode deixar GET público ou colocar authMiddleware em tudo)
router.get('/', SalaController.listarSalas);
router.get('/:id', SalaController.buscarSalaPorId);

// Rotas protegidas pelo middleware (precisa estar logado com Bearer Token)
router.post('/', authMiddleware, SalaController.criarSala);
router.put('/:id', authMiddleware, SalaController.atualizarSala);
router.delete('/:id', authMiddleware, SalaController.deletarSala);

module.exports = router;