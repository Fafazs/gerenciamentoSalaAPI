// controllers/salaController.js
const SalaModel = require('../models/salas');

class SalaController {
    // RF006: Listar todas as salas
    static async listarSalas(req, res) {
        try {
            const salas = await SalaModel.listarTodas();
            return res.json({
                sucesso: true,
                quantidade: salas.length,
                dados: salas
            });
        } catch (erro) {
            console.error("Erro listarSalas:", erro);
            return res.status(500).json({
                erro: "Erro ao buscar salas no banco de dados.",
                detalhe: erro.message
            });
        }
    }

    static async buscarSalaPorId(req, res) {
        try {
            const sala = await SalaModel.buscarPorId(req.params.id);
            if (!sala) return res.status(404).json({ erro: "Sala não encontrada." });
            return res.json({ sucesso: true, sala });
        } catch (erro) {
            return res.status(500).json({ erro: "Erro ao buscar sala.", detalhe: erro.message });
        }
    }

    // RF007: Criar uma nova sala com categoria e recursos
    static async criarSala(req, res) {
        const { nome, categoria, capacidade, recursos } = req.body;

        if (!nome || capacidade === undefined || capacidade === null) {
            return res.status(400).json({ erro: "Campos obrigatórios: nome e capacidade." });
        }

        const capacidadeNum = Number(capacidade);
        if (isNaN(capacidadeNum) || capacidadeNum <= 0) {
            return res.status(400).json({ erro: "A capacidade deve ser um número maior que zero." });
        }

        const categoriaNormalizada = SalaModel.normalizarCategoria(categoria);
        const recursosNormalizados = SalaModel.normalizarRecursos(recursos);

        try {
            const id = await SalaModel.criar({
                nome: nome.trim(),
                categoria: categoriaNormalizada,
                capacidade: capacidadeNum,
                recursos: recursosNormalizados
            });
            return res.status(201).json({
                sucesso: true,
                mensagem: "Sala criada com sucesso!",
                criadoPor: req.user?.email,
                sala: {
                    id,
                    nome: nome.trim(),
                    categoria: categoriaNormalizada,
                    capacidade: capacidadeNum,
                    recursos: recursosNormalizados
                }
            });
        } catch (erro) {
            console.error("Erro criarSala:", erro);
            return res.status(500).json({
                erro: "Erro ao cadastrar sala no banco de dados.",
                detalhe: erro.message
            });
        }
    }

    // Atualizar sala (nome, categoria, capacidade, recursos e ativa)
    static async atualizarSala(req, res) {
        const { id } = req.params;
        const { nome, categoria, capacidade, recursos, ativa } = req.body;

        if (capacidade !== undefined) {
            const capacidadeNum = Number(capacidade);
            if (isNaN(capacidadeNum) || capacidadeNum <= 0) {
                return res.status(400).json({ erro: "A capacidade deve ser um número maior que zero." });
            }
        }

        try {
            const salaAtualizada = await SalaModel.atualizar(Number(id), {
                nome: nome !== undefined ? nome.trim() : undefined,
                categoria,
                capacidade,
                recursos,
                ativa
            });

            if (!salaAtualizada) {
                return res.status(404).json({ erro: "Sala não encontrada." });
            }

            return res.json({
                sucesso: true,
                mensagem: "Sala atualizada com sucesso!",
                sala: salaAtualizada
            });
        } catch (erro) {
            return res.status(500).json({ erro: "Erro ao atualizar sala.", detalhe: erro.message });
        }
    }

    // RF008: Deletar uma sala por ID
    static async deletarSala(req, res) {
        const { id } = req.params;

        try {
            const idNumerico = Number(id);
            if (isNaN(idNumerico)) {
                return res.status(400).json({ erro: "ID de sala inválido." });
            }

            const linhasAfetadas = await SalaModel.deletar(idNumerico);

            if (!linhasAfetadas || linhasAfetadas === 0) {
                return res.status(404).json({ erro: `Sala com ID ${id} não foi encontrada.` });
            }

            return res.json({
                sucesso: true,
                mensagem: "Sala deletada com sucesso!"
            });
        } catch (erro) {
            console.error("Erro ao deletar sala:", erro.message);

            if (erro.code === '23503' || (erro.message && erro.message.toLowerCase().includes('foreign key'))) {
                return res.status(400).json({
                    erro: "Não é possível deletar esta sala pois existem reservas vinculadas a ela. Cancele ou remova as reservas primeiro."
                });
            }

            return res.status(500).json({
                erro: "Erro ao deletar sala no banco de dados.",
                detalhe: erro.message
            });
        }
    }
}

module.exports = SalaController;