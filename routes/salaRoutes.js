// routes/salaRoutes.js
const express = require('express');
const router = express.Router();
const SalaController = require('../controllers/salaController');
const authMiddleware = require('../middlewares/authMiddleware');
const adminMiddleware = require('../middlewares/adminMiddleware');

// Rota pública ou protegida (você pode deixar GET público ou colocar authMiddleware em tudo)
router.get('/', SalaController.listarSalas);
router.get('/:id', SalaController.buscarSalaPorId);

// Rotas protegidas pelo middleware (precisa estar logado com Bearer Token)
router.post('/', [authMiddleware, adminMiddleware], SalaController.criarSala);
router.put('/:id', [authMiddleware, adminMiddleware], SalaController.atualizarSala);
router.delete('/:id', [authMiddleware, adminMiddleware], SalaController.deletarSala);

module.exports = router;