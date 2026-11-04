const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');
const ReservaModel = require('../models/reservas');
const SalaModel = require('../models/salas');

const keyPath = path.join(__dirname, '../credentials.json');
const temCredenciais = fs.existsSync(keyPath);

function getGoogleCalendarClient() {
    if (!temCredenciais) return null;
    const auth = new google.auth.GoogleAuth({
        keyFile: keyPath,
        scopes: ['https://www.googleapis.com/auth/calendar']
    });
    return google.calendar({ version: 'v3', auth });
}

class ReservaController {
    
    // ROTA GERAL: Formatação Elegante de Todas as Reservas
    static async listarTodasReservas(req, res) {
        try {
            const reservasRaw = await ReservaModel.listarTodas();

            const formatarReservaElegante = (r) => {
                const dataInicioObj = new Date(r.inicio);
                const dataFimObj = new Date(r.fim);

                const dataFormatada = dataInicioObj.toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' });
                
                const horaInicio = dataInicioObj.toLocaleTimeString('pt-BR', { 
                    timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit' 
                });
                const horaFim = dataFimObj.toLocaleTimeString('pt-BR', { 
                    timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit' 
                });

                return {
                    id: r.id,
                    sala: r.nomeSala || `Sala ID: ${r.salaId}`,
                    reservaDetalhes: {
                        titulo: r.titulo,
                        descricao: r.descricao,
                        responsavel: r.emailResponsavel
                    },
                    agendamento: {
                        data: dataFormatada,
                        horario: `De ${horaInicio} até ${horaFim}`,
                        statusGeral: r.status
                    },
                    sistema: {
                        googleEventId: r.googleEventId || "Não sincronizado",
                        criadorOriginalId: r.userId || "Sistema Legado"
                    }
                };
            };

            const reservasElegantes = reservasRaw.map(formatarReservaElegante);

            return res.json({ 
                sucesso: true, 
                quantidade: reservasElegantes.length, 
                resumo_reservas: reservasElegantes 
            });
        } catch (erro) {
            return res.status(500).json({ erro: "Erro ao listar reservas.", detalhe: erro.message });
        }
    }

    // RF001: Listar disponibilidade dos próximos 30 dias (TAMBÉM FORMATADO!)
    static async listarDisponibilidade(req, res) {
        try {
            const reservasRaw = await ReservaModel.listarDisponibilidade30Dias();
            
            const formatarReservaElegante = (r) => {
                const dataInicioObj = new Date(r.inicio);
                const dataFimObj = new Date(r.fim);
                const dataFormatada = dataInicioObj.toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' });
                const horaInicio = dataInicioObj.toLocaleTimeString('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit' });
                const horaFim = dataFimObj.toLocaleTimeString('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit' });

                return {
                    id: r.id,
                    sala: r.nomeSala || `Sala ID: ${r.salaId}`,
                    titulo: r.titulo,
                    data: dataFormatada,
                    horario: `${horaInicio} às ${horaFim}`
                };
            };

            const reservasElegantes = reservasRaw.map(formatarReservaElegante);
            
            return res.json({ 
                sucesso: true, 
                quantidade: reservasElegantes.length, 
                proximosAgendamentos: reservasElegantes 
            });
        } catch (erro) {
            return res.status(500).json({ erro: "Erro ao consultar disponibilidade.", detalhe: erro.message });
        }
    }

    // RF002 e RF005: Criar reserva
    static async criarReserva(req, res) {
        const { salaId, inicio, fim, titulo, descricao } = req.body;
        const emailResponsavel = req.body.emailResponsavel || req.user?.email;

        if (!salaId || !emailResponsavel || !inicio || !fim) {
            return res.status(400).json({ erro: "Campos obrigatórios: salaId, emailResponsavel, inicio, fim." });
        }

        const dataInicio = new Date(inicio);
        const dataFim = new Date(fim);

        if (isNaN(dataInicio) || isNaN(dataFim) || dataFim <= dataInicio) {
            return res.status(400).json({ erro: "Datas inválidas ou horário de fim anterior ao início." });
        }

        const isoInicio = dataInicio.toISOString();
        const isoFim = dataFim.toISOString();

        try {
            const sala = await SalaModel.buscarPorId(salaId);
            if (!sala) return res.status(404).json({ erro: "Sala informada não existe." });

            const conflito = await ReservaModel.verificarConflito(salaId, isoInicio, isoFim);
            if (conflito) return res.status(409).json({ erro: "Conflito de horário: Sala já ocupada." });

            const reservaId = await ReservaModel.criar({
                salaId: Number(salaId),
                emailResponsavel,
                titulo: titulo || `Reserva: ${sala.nome}`,
                descricao: descricao || `Responsável: ${emailResponsavel}`,
                inicio: isoInicio,
                fim: isoFim,
                status: 'PENDENTE'
            });

            let googleEventId;
            if (temCredenciais) {
                try {
                    const calendar = getGoogleCalendarClient();
                    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';
                    const googleResponse = await calendar.events.insert({
                        calendarId,
                        resource: {
                            summary: titulo || `Reserva: ${sala.nome}`,
                            description: descricao || `Responsável: ${emailResponsavel}`,
                            start: { dateTime: isoInicio },
                            end: { dateTime: isoFim }
                        }
                    });
                    googleEventId = googleResponse.data.id;
                } catch (googleError) {
                    await ReservaModel.deletar(reservaId);
                    return res.status(502).json({ erro: "Falha no Google Calendar.", detalhe: googleError.message });
                }
            } else {
                googleEventId = `mock_google_id_${Date.now()}`;
            }

            await ReservaModel.confirmarComGoogle(reservaId, googleEventId);

            return res.status(201).json({
                sucesso: true,
                mensagem: "Reserva criada com sucesso!",
                reservaId
            });
        } catch (erro) {
            return res.status(500).json({ erro: "Erro no servidor.", detalhe: erro.message });
        }
    }

    // RF003: Atualizar reserva
    static async atualizarReserva(req, res) {
        const { id } = req.params;
        const { salaId, inicio, fim, titulo } = req.body;
        try {
            const idNumerico = Number(id);
            const reserva = await ReservaModel.buscarPorId(idNumerico);
            if (!reserva) return res.status(404).json({ erro: "Reserva não encontrada." });

            const novaSalaId = salaId ? Number(salaId) : reserva.salaId;
            const isoNovoInicio = inicio ? new Date(inicio).toISOString() : reserva.inicio;
            const isoNovoFim = fim ? new Date(fim).toISOString() : reserva.fim;

            const conflito = await ReservaModel.verificarConflito(novaSalaId, isoNovoInicio, isoNovoFim, idNumerico);
            if (conflito) return res.status(409).json({ erro: "Conflito com outra reserva existente." });

            if (temCredenciais && reserva.googleEventId && !reserva.googleEventId.startsWith('mock_')) {
                try {
                    const calendar = getGoogleCalendarClient();
                    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';
                    await calendar.events.patch({
                        calendarId,
                        eventId: reserva.googleEventId,
                        resource: { summary: titulo, start: { dateTime: isoNovoInicio }, end: { dateTime: isoNovoFim } }
                    });
                } catch (err) {}
            }

            await ReservaModel.atualizar(idNumerico, { salaId: novaSalaId, inicio: isoNovoInicio, fim: isoNovoFim, titulo });
            return res.json({ sucesso: true, mensagem: "Reserva atualizada." });
        } catch (erro) {
            return res.status(500).json({ erro: "Erro ao atualizar.", detalhe: erro.message });
        }
    }

    // RF004: Cancelar reserva (Soft-delete)
    static async cancelarReserva(req, res) {
        const { id } = req.params;
        try {
            const idNumerico = Number(id);
            const reserva = await ReservaModel.buscarPorId(idNumerico);
            if (!reserva) return res.status(404).json({ erro: "Reserva não encontrada." });

            if (temCredenciais && reserva.googleEventId && !reserva.googleEventId.startsWith('mock_')) {
                try {
                    const calendar = getGoogleCalendarClient();
                    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';
                    await calendar.events.delete({ calendarId, eventId: reserva.googleEventId });
                } catch (err) {}
            }
            await ReservaModel.cancelar(idNumerico);
            return res.json({ sucesso: true, mensagem: "Reserva cancelada." });
        } catch (erro) {
            return res.status(500).json({ erro: "Erro ao cancelar.", detalhe: erro.message });
        }
    }

    // RF004-B: Deletar permanente
    static async deletarReserva(req, res) {
        const { id } = req.params;
        try {
            const idNumerico = Number(id);
            const reserva = await ReservaModel.buscarPorId(idNumerico);
            if (!reserva) return res.status(404).json({ erro: "Não encontrada." });

            if (temCredenciais && reserva.googleEventId && !reserva.googleEventId.startsWith('mock_')) {
                try {
                    const calendar = getGoogleCalendarClient();
                    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';
                    await calendar.events.delete({ calendarId, eventId: reserva.googleEventId });
                } catch (err) {}
            }
            await ReservaModel.deletar(idNumerico);
            return res.json({ sucesso: true, mensagem: "Reserva deletada." });
        } catch (erro) {
            return res.status(500).json({ erro: "Erro ao deletar.", detalhe: erro.message });
        }
    }

    static async obterCronogramaDiario(req, res) {
        try {
            const fusoHorario = process.env.TIMEZONE_OFFSET || '-03:00';
            const hojeLocal = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
            const dataConsulta = req.query.data || hojeLocal;

            const inicioDia = new Date(`${dataConsulta}T00:00:00${fusoHorario}`);
            const fimDia = new Date(`${dataConsulta}T23:59:59.999${fusoHorario}`);
            const diaSemana = inicioDia.getUTCDay();

            const { salas, reservas } = await ReservaModel.buscarDadosCronograma(
                inicioDia.toISOString(),
                fimDia.toISOString(),
                diaSemana
            );

            const formatarHoraLocal = (dataISO) => {
                const d = new Date(dataISO);
                return d.toLocaleTimeString('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit' });
            };

            const cronogramaSalas = salas.map(sala => {
                if (!sala.expediente) {
                    return { salaId: sala.id, nomeSala: sala.nome, capacidade: sala.capacidade, abertaHoje: false, agenda: [] };
                }

                const { horaAbertura, horaFechamento } = sala.expediente;
                const aberturaDate = new Date(`${dataConsulta}T${horaAbertura}${fusoHorario}`);
                const fechamentoDate = new Date(`${dataConsulta}T${horaFechamento}${fusoHorario}`);
                
                const reservasDaSala = reservas.filter(r => Number(r.salaId) === Number(sala.id));

                let minutosOcupados = 0;
                const agenda = [];
                let cursorGrade = new Date(aberturaDate);
                
                while (cursorGrade < fechamentoDate) {
                    let fimBloco = new Date(cursorGrade.getTime() + 60 * 60 * 1000);
                    if (fimBloco > fechamentoDate) fimBloco = fechamentoDate;

                    const reservasNoBloco = reservasDaSala.filter(r => {
                        const resInicio = new Date(r.inicio);
                        const resFim = new Date(r.fim);
                        return resInicio < fimBloco && resFim > cursorGrade;
                    });

                    const detalhesReservas = reservasNoBloco.map(r => ({
                        id: r.id,
                        titulo: r.titulo,
                        responsavel: r.emailResponsavel,
                        horarioExato: `${formatarHoraLocal(r.inicio)} às ${formatarHoraLocal(r.fim)}`,
                        status: r.status
                    }));

                    agenda.push({
                        blocoHorario: `${formatarHoraLocal(cursorGrade)} - ${formatarHoraLocal(fimBloco)}`,
                        status: reservasNoBloco.length > 0 ? '🔴 Ocupado' : '🟢 Livre',
                        reservas: detalhesReservas
                    });

                    cursorGrade = fimBloco;
                }

                const minutosTotaisExpediente = Math.max(0, Math.round((fechamentoDate - aberturaDate) / 60000));
                reservasDaSala.forEach(r => {
                    const i = new Date(r.inicio) < aberturaDate ? aberturaDate : new Date(r.inicio);
                    const f = new Date(r.fim) > fechamentoDate ? fechamentoDate : new Date(r.fim);
                    if (f > i) minutosOcupados += Math.round((f - i) / 60000);
                });

                return {
                    salaId: sala.id,
                    nomeSala: sala.nome,
                    metricas: {
                        taxaOcupacaoPercentual: minutosTotaisExpediente > 0 ? Number(((minutosOcupados / minutosTotaisExpediente) * 100).toFixed(1)) : 0
                    },
                    agenda
                };
            });

            return res.json({ sucesso: true, data: dataConsulta, diaSemana, salas: cronogramaSalas });

        } catch (erro) {
            return res.status(500).json({ erro: "Erro ao gerar o cronograma diário.", detalhe: erro.message });
        }
    }
}

module.exports = ReservaController;