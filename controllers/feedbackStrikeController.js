// controllers/feedbackStrikeController.js
const supabase = require('../config/database');

const CATEGORIAS_STRIKE = ['NAO_COMPARECEU', 'ATRASO'];

class FeedbackStrikeController {
    // Lista reservas encerradas do usuário logado que ainda não tiveram feedback
    static async listarPendentesFeedback(req, res) {
        try {
            const agoraISO = new Date().toISOString();

            const { data, error } = await supabase
                .from('reservas')
                .select('id, salaId, titulo, inicio, fim, status, itens_declarados, salas(nome, categoria)')
                .eq('userId', req.user.id)
                .eq('status', 'CONFIRMADO')
                .eq('feedback_enviado', false)
                .lt('fim', agoraISO)
                .order('fim', { ascending: true });

            if (error) throw error;

            const pendentes = (data || []).map(({ salas, ...r }) => ({
                ...r,
                nomeSala: salas?.nome || `Sala ${r.salaId}`,
                categoriaSala: salas?.categoria || null
            }));

            return res.json({
                sucesso: true,
                quantidade: pendentes.length,
                pendentes
            });
        } catch (erro) {
            return res.status(500).json({ erro: 'Erro ao buscar feedbacks pendentes.', detalhe: erro.message });
        }
    }

    // Registra o feedback obrigatório e gera strike automático se aplicável
    static async enviarFeedback(req, res) {
        const reservaId = Number(req.params.id);
        const { deuCerto, nota, categoriaProblema, justificativa } = req.body;

        if (typeof deuCerto !== 'boolean') {
            return res.status(400).json({ erro: 'Informe se deu certo utilizar o espaço (deuCerto: true/false).' });
        }

        if (deuCerto && (!nota || Number(nota) < 1 || Number(nota) > 5)) {
            return res.status(400).json({ erro: 'Avalie o espaço com uma nota de 1 a 5.' });
        }

        if (!deuCerto && (!categoriaProblema || !justificativa || !justificativa.trim())) {
            return res.status(400).json({ erro: 'Selecione o motivo do problema e escreva uma justificativa.' });
        }

        try {
            const { data: reserva, error: resError } = await supabase
                .from('reservas')
                .select('*')
                .eq('id', reservaId)
                .maybeSingle();

            if (resError) throw resError;
            if (!reserva) return res.status(404).json({ erro: 'Reserva não encontrada.' });

            if (reserva.userId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ erro: 'Você não pode responder feedback de outra pessoa.' });
            }

            if (reserva.feedback_enviado) {
                return res.status(400).json({ erro: 'O feedback desta reserva já foi enviado.' });
            }

            const { error: insertError } = await supabase
                .from('feedbacks_reservas')
                .insert([{
                    reservaId,
                    userId: reserva.userId || req.user.id,
                    deu_certo: deuCerto,
                    nota: deuCerto ? Number(nota) : null,
                    categoria_problema: deuCerto ? null : categoriaProblema,
                    justificativa: justificativa?.trim() || null
                }]);

            if (insertError) throw insertError;

            await supabase
                .from('reservas')
                .update({ feedback_enviado: true })
                .eq('id', reservaId);

            let strikeGerado = false;
            if (!deuCerto && CATEGORIAS_STRIKE.includes(categoriaProblema) && reserva.userId) {
                const { error: strikeError } = await supabase
                    .from('strikes')
                    .insert([{
                        userId: reserva.userId,
                        reservaId,
                        motivo: `${categoriaProblema}: ${justificativa.trim()}`,
                        status: 'ATIVO'
                    }]);

                if (!strikeError) {
                    strikeGerado = true;
                    const { count } = await supabase
                        .from('strikes')
                        .select('*', { count: 'exact', head: true })
                        .eq('userId', reserva.userId)
                        .eq('status', 'ATIVO');

                    if ((count || 0) >= 3) {
                        await supabase
                            .from('users')
                            .update({ bloqueado_reservas: true })
                            .eq('id', reserva.userId);
                    }
                }
            }

            return res.status(201).json({
                sucesso: true,
                mensagem: strikeGerado
                    ? 'Feedback registrado. Um strike foi aplicado por não consumação do horário (abonável pela diretoria).'
                    : 'Feedback enviado com sucesso! Obrigado pela avaliação.',
                strikeGerado
            });
        } catch (erro) {
            return res.status(500).json({ erro: 'Erro ao salvar feedback.', detalhe: erro.message });
        }
    }

    // Lista strikes (ADMIN vê todos; usuário vê os próprios)
    static async listarStrikes(req, res) {
        try {
            let query = supabase
                .from('strikes')
                .select('*, users!strikes_userId_fkey(nome, email), reservas(titulo, inicio)')
                .order('created_at', { ascending: false });

            if (req.user.role !== 'ADMIN') {
                query = query.eq('userId', req.user.id);
            }

            const { data, error } = await query;
            if (error) throw error;

            return res.json({ sucesso: true, strikes: data || [] });
        } catch (erro) {
            return res.status(500).json({ erro: 'Erro ao listar strikes.', detalhe: erro.message });
        }
    }

    // ADMIN abona strike com justa causa
    static async abonarStrike(req, res) {
        const strikeId = Number(req.params.id);
        const { justificativaAbono } = req.body;

        if (!justificativaAbono || !justificativaAbono.trim()) {
            return res.status(400).json({ erro: 'Informe a justificativa do abono.' });
        }

        try {
            const { data: strike, error: findErr } = await supabase
                .from('strikes')
                .select('*')
                .eq('id', strikeId)
                .maybeSingle();

            if (findErr) throw findErr;
            if (!strike) return res.status(404).json({ erro: 'Strike não encontrado.' });

            const { error: updErr } = await supabase
                .from('strikes')
                .update({
                    status: 'ABONADO',
                    justificativa_abono: justificativaAbono.trim(),
                    abonado_por: req.user.id,
                    abonado_em: new Date().toISOString()
                })
                .eq('id', strikeId);

            if (updErr) throw updErr;

            // Recalcula se o usuário ainda tem >= 3 strikes ativos
            const { count } = await supabase
                .from('strikes')
                .select('*', { count: 'exact', head: true })
                .eq('userId', strike.userId)
                .eq('status', 'ATIVO');

            if ((count || 0) < 3) {
                await supabase
                    .from('users')
                    .update({ bloqueado_reservas: false })
                    .eq('id', strike.userId);
            }

            return res.json({ sucesso: true, mensagem: 'Strike abonado com sucesso!' });
        } catch (erro) {
            return res.status(500).json({ erro: 'Erro ao abonar strike.', detalhe: erro.message });
        }
    }
}

module.exports = FeedbackStrikeController;
