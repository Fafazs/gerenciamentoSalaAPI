// controllers/reservaController.js
const ReservaModel = require('../models/reservas');
const SalaModel = require('../models/salas');
const {
    getCalendarClientParaUsuario,
    registrarEventoSincronizado,
    buscarEventoSincronizado,
    atualizarStatusSincronizado
} = require('../services/googleCalendarService');
const supabase = require('../config/database');

const LIMITE_STRIKES = 3;
const ITEM_APENAS_ESPACO = 'Apenas espaço físico / mesas';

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
                    salaId: r.salaId,
                    sala: r.nomeSala || `Sala ID: ${r.salaId}`,
                    categoriaSala: r.categoriaSala || null,
                    reservaDetalhes: {
                        titulo: r.titulo,
                        descricao: r.descricao,
                        responsavel: r.emailResponsavel,
                        itensDeclarados: r.itens_declarados || []
                    },
                    agendamento: {
                        data: dataFormatada,
                        inicioISO: r.inicio,
                        fimISO: r.fim,
                        horario: `De ${horaInicio} até ${horaFim}`,
                        statusGeral: r.status,
                        feedbackEnviado: Boolean(r.feedback_enviado)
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

    // RF001: Listar disponibilidade dos próximos 30 dias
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

    // RF002 e RF005: Criar reserva com OAuth2 do usuário e registro em eventos_sincronizados
    static async criarReserva(req, res) {
        const { salaId, inicio, fim, titulo, descricao, itensDeclarados } = req.body;
        const userId = req.user?.id;
        const isAdmin = req.user?.role === 'ADMIN';
        const emailResponsavel = (isAdmin && req.body.emailResponsavel) ? req.body.emailResponsavel : req.user?.email;

        if (!salaId || !emailResponsavel || !inicio || !fim) {
            return res.status(400).json({ erro: "Campos obrigatórios: salaId, inicio, fim." });
        }

        if (!Array.isArray(itensDeclarados) || itensDeclarados.length === 0) {
            return res.status(400).json({
                erro: "É obrigatório declarar ao menos um equipamento ou item que pretende utilizar no espaço."
            });
        }

        const itensLimpos = [...new Set(itensDeclarados.map(i => String(i).trim()).filter(Boolean))];
        if (itensLimpos.length === 0) {
            return res.status(400).json({
                erro: "Selecione ao menos um item válido para realizar a reserva."
            });
        }

        const dataInicio = new Date(inicio);
        const dataFim = new Date(fim);

        if (isNaN(dataInicio) || isNaN(dataFim) || dataFim <= dataInicio) {
            return res.status(400).json({ erro: "Datas inválidas ou horário de fim anterior ao início." });
        }

        const isoInicio = dataInicio.toISOString();
        const isoFim = dataFim.toISOString();

        // Verifica se cai em sábado (6) ou domingo (0) no fuso de Fortaleza
        const diaSemanaInicio = new Date(
            dataInicio.toLocaleString('en-US', { timeZone: 'America/Fortaleza' })
        ).getDay();

        if (diaSemanaInicio === 0 || diaSemanaInicio === 6) {
            return res.status(400).json({
                erro: 'Não é possível realizar agendamentos aos sábados e domingos.'
            });
        }

        try {
            if (!isAdmin && userId) {
                const strikesAtivos = await ReservaModel.contarStrikesAtivos(userId);
                if (req.user?.bloqueado_reservas || strikesAtivos >= LIMITE_STRIKES) {
                    return res.status(403).json({
                        erro: `Reservas bloqueadas: você possui ${strikesAtivos} strike(s) ativo(s). Procure a diretoria para solicitar abono.`
                    });
                }
            }

            const sala = await SalaModel.buscarPorId(salaId);
            if (!sala) return res.status(404).json({ erro: "Sala informada não existe." });
            if (sala.ativa === false) {
                return res.status(400).json({ erro: "Esta sala está desativada para novos agendamentos." });
            }

            const recursosDisponiveis = Array.isArray(sala.recursos) ? sala.recursos : [];
            const itensInvalidos = itensLimpos.filter(
                item => item !== ITEM_APENAS_ESPACO && !recursosDisponiveis.includes(item)
            );
            if (itensInvalidos.length > 0) {
                return res.status(400).json({
                    erro: `Os seguintes itens não pertencem a esta sala: ${itensInvalidos.join(', ')}.`
                });
            }

            const bloqueio = await ReservaModel.verificarBloqueioExcecao(salaId, isoInicio, isoFim);
            if (bloqueio) {
                return res.status(409).json({
                    erro: `Reserva bloqueada por exceção (${bloqueio.tipo}): ${bloqueio.motivo}`
                });
            }

            const conflito = await ReservaModel.verificarConflito(salaId, isoInicio, isoFim);
            if (conflito) return res.status(409).json({ erro: "Conflito de horário: Sala já ocupada." });

            const tituloFinal = titulo || `Reserva: ${sala.nome}`;
            const descricaoCompleta = [
                descricao?.trim(),
                `Sala: ${sala.nome}`,
                `Itens declarados: ${itensLimpos.join(', ')}`,
                `Responsável: ${emailResponsavel}`
            ].filter(Boolean).join(' | ');

            if (userId && req.user?.email) {
                const { error: syncUserErr } = await supabase
                    .from('users')
                    .upsert(
                        [{
                            id: userId,
                            email: req.user.email,
                            nome: req.user.nome || req.user.email.split('@')[0],
                            role: (req.user.role || 'USER').toUpperCase()
                        }],
                        { onConflict: 'id', ignoreDuplicates: true }
                    );

                if (syncUserErr) {
                    console.warn('[criarReserva] Aviso ao sincronizar usuário em public.users:', syncUserErr.message);
                }
            }

            const reservaId = await ReservaModel.criar({
                salaId: Number(salaId),
                userId,
                emailResponsavel,
                titulo: tituloFinal,
                descricao: descricaoCompleta,
                itensDeclarados: itensLimpos,
                inicio: isoInicio,
                fim: isoFim,
                status: 'PENDENTE'
            });

            let googleEventId = null;
            let sincronizadoGoogle = false;

            try {
                const googleCtx = await getCalendarClientParaUsuario(userId);
                if (googleCtx) {
                    try {
                        const googleResponse = await googleCtx.calendar.events.insert({
                            calendarId: googleCtx.calendarId,
                            requestBody: {
                                summary: tituloFinal,
                                description: descricaoCompleta,
                                start: { dateTime: isoInicio },
                                end: { dateTime: isoFim }
                            }
                        });

                        googleEventId = googleResponse.data.id;
                        sincronizadoGoogle = true;

                        await registrarEventoSincronizado({
                            reservaId,
                            userId: googleCtx.userId,
                            googleEventId,
                            googleCalendarId: googleCtx.calendarId,
                            statusSync: 'SINCRONIZADO'
                        });
                    } catch (googleError) {
                        console.warn('Falha ao sincronizar evento no Google Calendar do usuário:', googleError.message);
                        await registrarEventoSincronizado({
                            reservaId,
                            userId: googleCtx.userId,
                            googleEventId: 'pendente',
                            googleCalendarId: googleCtx.calendarId,
                            statusSync: 'ERRO'
                        }).catch(() => {});
                    }
                }
            } catch (ctxError) {
                console.warn('Falha ao obter cliente Google Calendar:', ctxError.message);
            }

            await ReservaModel.confirmarComGoogle(reservaId, googleEventId);

            return res.status(201).json({
                sucesso: true,
                mensagem: "Reserva criada com sucesso!",
                reservaId,
                itensDeclarados: itensLimpos,
                sincronizadoGoogle,
                googleEventId
            });
        } catch (erro) {
            console.error('[criarReserva] Erro:', erro);
            return res.status(500).json({ erro: "Erro no servidor.", detalhe: erro.message });
        }
    }

    // RF003: Atualizar reserva e sincronizar com eventos_sincronizados
    static async atualizarReserva(req, res) {
        const { id } = req.params;
        const { salaId, inicio, fim, titulo, descricao, itensDeclarados } = req.body;
        try {
            const idNumerico = Number(id);
            const reserva = await ReservaModel.buscarPorId(idNumerico);
            if (!reserva) return res.status(404).json({ erro: "Reserva não encontrada." });

            const isAdmin = req.user?.role === 'ADMIN';
            const isDono = reserva.userId === req.user?.id || reserva.emailResponsavel === req.user?.email;
            if (!isAdmin && !isDono) {
                return res.status(403).json({ erro: "Você não tem permissão para alterar esta reserva." });
            }

            const novaSalaId = salaId ? Number(salaId) : reserva.salaId;
            const isoNovoInicio = inicio ? new Date(inicio).toISOString() : reserva.inicio;
            const isoNovoFim = fim ? new Date(fim).toISOString() : reserva.fim;
            const novoTitulo = titulo !== undefined ? titulo : reserva.titulo;

            // Verifica se cai em sábado (6) ou domingo (0) no fuso de Fortaleza
            const diaSemanaInicio = new Date(
                new Date(isoNovoInicio).toLocaleString('en-US', { timeZone: 'America/Fortaleza' })
            ).getDay();

            if (diaSemanaInicio === 0 || diaSemanaInicio === 6) {
                return res.status(400).json({
                    erro: 'Não é possível realizar agendamentos aos sábados e domingos.'
                });
            }

            const bloqueio = await ReservaModel.verificarBloqueioExcecao(novaSalaId, isoNovoInicio, isoNovoFim);
            if (bloqueio) {
                return res.status(409).json({
                    erro: `Atualização bloqueada por exceção (${bloqueio.tipo}): ${bloqueio.motivo}`
                });
            }

            const conflito = await ReservaModel.verificarConflito(novaSalaId, isoNovoInicio, isoNovoFim, idNumerico);
            if (conflito) return res.status(409).json({ erro: "Conflito com outra reserva existente." });

            const alvoUserId = reserva.userId || req.user?.id;
            const registroSync = await buscarEventoSincronizado(idNumerico, alvoUserId).catch(() => null);
            const googleEventId = registroSync?.google_event_id || (
                reserva.googleEventId && !reserva.googleEventId.startsWith('mock_') ? reserva.googleEventId : null
            );

            if (googleEventId && googleEventId !== 'pendente') {
                try {
                    const googleCtx = await getCalendarClientParaUsuario(alvoUserId);
                    if (googleCtx) {
                        await googleCtx.calendar.events.patch({
                            calendarId: registroSync?.google_calendar_id || googleCtx.calendarId,
                            eventId: googleEventId,
                            requestBody: {
                                summary: novoTitulo,
                                ...(descricao !== undefined ? { description: descricao } : {}),
                                start: { dateTime: isoNovoInicio },
                                end: { dateTime: isoNovoFim }
                            }
                        });

                        await registrarEventoSincronizado({
                            reservaId: idNumerico,
                            userId: alvoUserId,
                            googleEventId,
                            googleCalendarId: registroSync?.google_calendar_id || googleCtx.calendarId,
                            statusSync: 'ATUALIZADO'
                        });
                    }
                } catch (err) {
                    console.warn('Falha ao atualizar evento no Google Calendar:', err.message);
                }
            }

            await ReservaModel.atualizar(idNumerico, {
                salaId: novaSalaId,
                inicio: isoNovoInicio,
                fim: isoNovoFim,
                titulo: novoTitulo,
                descricao,
                itensDeclarados
            });

            return res.json({ sucesso: true, mensagem: "Reserva atualizada." });
        } catch (erro) {
            console.error('[atualizarReserva] Erro:', erro);
            return res.status(500).json({ erro: "Erro ao atualizar.", detalhe: erro.message });
        }
    }

    // RF004: Cancelar reserva (Soft-delete) e remover/marcar em eventos_sincronizados
    static async cancelarReserva(req, res) {
        const { id } = req.params;
        try {
            const idNumerico = Number(id);
            const reserva = await ReservaModel.buscarPorId(idNumerico);
            if (!reserva) return res.status(404).json({ erro: "Reserva não encontrada." });

            const isAdmin = req.user?.role === 'ADMIN';
            const isDono = reserva.userId === req.user?.id || reserva.emailResponsavel === req.user?.email;
            if (!isAdmin && !isDono) {
                return res.status(403).json({ erro: "Você não tem permissão para cancelar esta reserva." });
            }

            const alvoUserId = reserva.userId || req.user?.id;
            const registroSync = await buscarEventoSincronizado(idNumerico, alvoUserId).catch(() => null);
            const googleEventId = registroSync?.google_event_id || (
                reserva.googleEventId && !reserva.googleEventId.startsWith('mock_') ? reserva.googleEventId : null
            );

            if (googleEventId && googleEventId !== 'pendente') {
                try {
                    const googleCtx = await getCalendarClientParaUsuario(alvoUserId);
                    if (googleCtx) {
                        await googleCtx.calendar.events.delete({
                            calendarId: registroSync?.google_calendar_id || googleCtx.calendarId,
                            eventId: googleEventId
                        });
                    }
                } catch (err) {
                    console.warn('Falha ao excluir evento no Google Calendar:', err.message);
                }
                await atualizarStatusSincronizado(idNumerico, alvoUserId, 'DELETADO').catch(() => {});
            }

            await ReservaModel.cancelar(idNumerico);
            return res.json({ sucesso: true, mensagem: "Reserva cancelada." });
        } catch (erro) {
            console.error('[cancelarReserva] Erro:', erro);
            return res.status(500).json({ erro: "Erro ao cancelar.", detalhe: erro.message });
        }
    }

    // RF004-B: Deletar permanente
    static async deletarReserva(req, res) {
        const { id } = req.params;
        try {
            const idNumerico = Number(id);
            if (isNaN(idNumerico)) {
                return res.status(400).json({ erro: "ID de reserva inválido." });
            }

            const reserva = await ReservaModel.buscarPorId(idNumerico);
            if (!reserva) return res.status(404).json({ erro: "Reserva não encontrada." });

            const isAdmin = req.user?.role?.toUpperCase() === 'ADMIN';
            const emailUser = (req.user?.email || '').trim().toLowerCase();
            const emailReserva = (reserva.emailResponsavel || '').trim().toLowerCase();
            const isDono = (reserva.userId && reserva.userId === req.user?.id) || (emailUser && emailReserva === emailUser);

            if (!isAdmin && !isDono) {
                return res.status(403).json({ erro: "Você não tem permissão para excluir esta reserva." });
            }

            const registroSync = await buscarEventoSincronizado(idNumerico, reserva.userId || req.user?.id).catch(() => null);
            const googleEventId = registroSync?.google_event_id || (
                reserva.googleEventId && !reserva.googleEventId.startsWith('mock_') && reserva.googleEventId !== 'pendente'
                    ? reserva.googleEventId
                    : null
            );

            if (googleEventId) {
                const googleCtx = await getCalendarClientParaUsuario(reserva.userId || req.user?.id).catch(() => null);
                if (googleCtx) {
                    try {
                        await googleCtx.calendar.events.delete({
                            calendarId: registroSync?.google_calendar_id || googleCtx.calendarId,
                            eventId: googleEventId
                        });
                    } catch (err) {
                        console.warn('Falha ao excluir evento no Google Calendar:', err.message);
                    }
                }
            }

            const removidas = await ReservaModel.deletar(idNumerico);
            if (!removidas) {
                return res.status(404).json({ erro: "Reserva não foi removida do banco." });
            }

            return res.json({ sucesso: true, mensagem: "Reserva deletada com sucesso!" });
        } catch (erro) {
            console.error('[deletarReserva] Erro:', erro);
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

            const { salas, reservas, bloqueios } = await ReservaModel.buscarDadosCronograma(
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
                    return { salaId: sala.id, nomeSala: sala.nome, categoria: sala.categoria, capacidade: sala.capacidade, abertaHoje: false, agenda: [] };
                }

                const { horaAbertura, horaFechamento } = sala.expediente;
                const aberturaDate = new Date(`${dataConsulta}T${horaAbertura}${fusoHorario}`);
                const fechamentoDate = new Date(`${dataConsulta}T${horaFechamento}${fusoHorario}`);

                const reservasDaSala = reservas.filter(r => Number(r.salaId) === Number(sala.id));
                const bloqueiosDaSala = bloqueios.filter(
                    b => b.salaId === null || Number(b.salaId) === Number(sala.id)
                );

                let minutosOcupados = 0;
                const agenda = [];
                let cursorGrade = new Date(aberturaDate);

                while (cursorGrade < fechamentoDate) {
                    let fimBloco = new Date(cursorGrade.getTime() + 60 * 60 * 1000);
                    if (fimBloco > fechamentoDate) fimBloco = fechamentoDate;

                    const bloqueioNoBloco = bloqueiosDaSala.find(b => {
                        const bInicio = new Date(b.inicio);
                        const bFim = new Date(b.fim);
                        return bInicio < fimBloco && bFim > cursorGrade;
                    });

                    const reservasNoBloco = reservasDaSala.filter(r => {
                        const resInicio = new Date(r.inicio);
                        const resFim = new Date(r.fim);
                        return resInicio < fimBloco && resFim > cursorGrade;
                    });

                    const detalhesReservas = reservasNoBloco.map(r => ({
                        id: r.id,
                        titulo: r.titulo,
                        responsavel: r.emailResponsavel,
                        itensDeclarados: r.itens_declarados || [],
                        horarioExato: `${formatarHoraLocal(r.inicio)} às ${formatarHoraLocal(r.fim)}`,
                        status: r.status
                    }));

                    let statusBloco = '🟢 Livre';
                    if (bloqueioNoBloco) {
                        statusBloco = `⛔ Bloqueado (${bloqueioNoBloco.tipo})`;
                    } else if (reservasNoBloco.length > 0) {
                        statusBloco = '🔴 Ocupado';
                    }

                    agenda.push({
                        blocoHorario: `${formatarHoraLocal(cursorGrade)} - ${formatarHoraLocal(fimBloco)}`,
                        status: statusBloco,
                        bloqueio: bloqueioNoBloco
                            ? { tipo: bloqueioNoBloco.tipo, motivo: bloqueioNoBloco.motivo }
                            : null,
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
                    categoria: sala.categoria,
                    recursos: sala.recursos,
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

    static async obterCronogramaPeriodo(req, res) {
        try {
            const fusoHorario = process.env.TIMEZONE_OFFSET || '-03:00';
            const { inicio, fim } = req.query;

            if (!inicio || !fim) {
                return res.status(400).json({ erro: 'Informe inicio e fim no formato YYYY-MM-DD.' });
            }

            const inicioISO = new Date(`${inicio}T00:00:00${fusoHorario}`).toISOString();
            const fimISO = new Date(`${fim}T23:59:59.999${fusoHorario}`).toISOString();

            const supabase = require('../config/database');
            const [{ data: reservas, error: rErr }, { data: bloqueios, error: bErr }] = await Promise.all([
                supabase
                    .from('reservas')
                    .select('id, salaId, userId, titulo, emailResponsavel, inicio, fim, status, salas(nome)')
                    .neq('status', 'CANCELADO')
                    .lt('inicio', fimISO)
                    .gt('fim', inicioISO)
                    .order('inicio', { ascending: true }),
                supabase
                    .from('bloqueios_excecoes')
                    .select('id, salaId, tipo, motivo, inicio, fim')
                    .lt('inicio', fimISO)
                    .gt('fim', inicioISO)
            ]);

            if (rErr) throw rErr;
            if (bErr) throw bErr;

            const formatarDataLocal = (iso) => {
                const parts = new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' }).split('/');
                return `${parts[2]}-${parts[1]}-${parts[0]}`;
            };
            const formatarHoraLocal = (iso) =>
                new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit' });

            const dias = {};
            (reservas || []).forEach(r => {
                const diaKey = formatarDataLocal(r.inicio);
                if (!dias[diaKey]) dias[diaKey] = { reservas: [], bloqueios: [] };
                dias[diaKey].reservas.push({
                    id: r.id,
                    salaId: r.salaId,
                    nomeSala: r.salas?.nome || `Sala ${r.salaId}`,
                    titulo: r.titulo,
                    responsavel: r.emailResponsavel,
                    horario: `${formatarHoraLocal(r.inicio)} - ${formatarHoraLocal(r.fim)}`,
                    status: r.status
                });
            });

            (bloqueios || []).forEach(b => {
                const diaKey = formatarDataLocal(b.inicio);
                if (!dias[diaKey]) dias[diaKey] = { reservas: [], bloqueios: [] };
                dias[diaKey].bloqueios.push({
                    id: b.id,
                    salaId: b.salaId,
                    tipo: b.tipo,
                    motivo: b.motivo
                });
            });

            return res.json({ sucesso: true, inicio, fim, dias });
        } catch (erro) {
            return res.status(500).json({ erro: 'Erro ao obter cronograma do período.', detalhe: erro.message });
        }
    }
}

module.exports = ReservaController;