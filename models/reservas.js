// models/reservas.js
const supabase = require('../config/database');

class ReservaModel {
    static async listarTodas() {
        const { data, error } = await supabase
            .from('reservas')
            .select('*, salas(nome, categoria)')
            .order('id', { ascending: false });

        if (error) throw error;

        return (data || []).map(({ salas, ...reserva }) => ({
            ...reserva,
            nomeSala: salas?.nome || null,
            categoriaSala: salas?.categoria || null
        }));
    }

    static async buscarPorId(id) {
        const { data, error } = await supabase
            .from('reservas')
            .select('*')
            .eq('id', Number(id))
            .maybeSingle();

        if (error) throw error;
        return data;
    }

    static async contarStrikesAtivos(userId) {
        if (!userId) return 0;
        const { count, error } = await supabase
            .from('strikes')
            .select('*', { count: 'exact', head: true })
            .eq('userId', userId)
            .eq('status', 'ATIVO');

        if (error) throw error;
        return count || 0;
    }

    static async verificarBloqueioExcecao(salaId, inicioISO, fimISO) {
        const { data, error } = await supabase
            .from('bloqueios_excecoes')
            .select('id, tipo, motivo, inicio, fim, salaId')
            .or(`salaId.is.null,salaId.eq.${Number(salaId)}`)
            .lt('inicio', fimISO)
            .gt('fim', inicioISO)
            .limit(1);

        if (error) throw error;
        return data && data.length > 0 ? data[0] : null;
    }

    static async verificarConflito(salaId, inicio, fim, reservaIdIgnorar = null) {
        const isoInicio = new Date(inicio).toISOString();
        const isoFim = new Date(fim).toISOString();

        let query = supabase
            .from('reservas')
            .select('id')
            .eq('salaId', Number(salaId))
            .neq('status', 'CANCELADO')
            .lt('inicio', isoFim)
            .gt('fim', isoInicio);

        if (reservaIdIgnorar) {
            query = query.neq('id', Number(reservaIdIgnorar));
        }

        const { data, error } = await query.limit(1);
        if (error) throw error;

        return data && data.length > 0;
    }

    static async buscarDadosCronograma(inicioDiaISO, fimDiaISO, diaSemana) {
        const [salasResponse, reservasResponse, bloqueiosResponse] = await Promise.all([
            supabase
                .from('salas')
                .select(`
                    id,
                    nome,
                    categoria,
                    capacidade,
                    recursos,
                    ativa,
                    horarios_funcionamento (
                        diaSemana,
                        horaAbertura,
                        horaFechamento
                    )
                `)
                .eq('ativa', true)
                .order('id', { ascending: true }),

            supabase
                .from('reservas')
                .select('id, salaId, userId, titulo, descricao, emailResponsavel, itens_declarados, inicio, fim, status')
                .neq('status', 'CANCELADO')
                .lt('inicio', fimDiaISO)
                .gt('fim', inicioDiaISO)
                .order('inicio', { ascending: true }),

            supabase
                .from('bloqueios_excecoes')
                .select('id, salaId, tipo, motivo, inicio, fim')
                .lt('inicio', fimDiaISO)
                .gt('fim', inicioDiaISO)
        ]);

        if (salasResponse.error) throw salasResponse.error;
        if (reservasResponse.error) throw reservasResponse.error;
        if (bloqueiosResponse.error) throw bloqueiosResponse.error;

        const salasFormatadas = (salasResponse.data || []).map(sala => {
            const expedienteHoje = (sala.horarios_funcionamento || []).find(
                h => Number(h.diaSemana) === Number(diaSemana)
            ) || {
                diaSemana,
                horaAbertura: '08:00:00',
                horaFechamento: '18:00:00'
            };

            return {
                id: sala.id,
                nome: sala.nome,
                categoria: sala.categoria,
                capacidade: sala.capacidade,
                recursos: sala.recursos || [],
                expediente: expedienteHoje
            };
        });

        return {
            salas: salasFormatadas,
            reservas: reservasResponse.data || [],
            bloqueios: bloqueiosResponse.data || []
        };
    }

    static async criar({
        salaId,
        userId,
        emailResponsavel,
        inicio,
        fim,
        titulo = null,
        descricao = null,
        itensDeclarados = [],
        status = 'PENDENTE'
    }) {
        const { data, error } = await supabase
            .from('reservas')
            .insert([{
                salaId: Number(salaId),
                userId,
                emailResponsavel,
                titulo,
                descricao,
                itens_declarados: itensDeclarados,
                inicio,
                fim,
                status
            }])
            .select('id')
            .single();

        if (error) throw error;
        return data.id;
    }

    static async confirmarComGoogle(id, googleEventId) {
        const { data, error } = await supabase
            .from('reservas')
            .update({ googleEventId, status: 'CONFIRMADO' })
            .eq('id', Number(id))
            .select('id');

        if (error) throw error;
        return data ? data.length : 0;
    }

    static async atualizar(id, { salaId, inicio, fim, titulo, descricao, itensDeclarados }) {
        const camposAtualizar = { salaId: Number(salaId), inicio, fim };
        if (titulo !== undefined) camposAtualizar.titulo = titulo;
        if (descricao !== undefined) camposAtualizar.descricao = descricao;
        if (Array.isArray(itensDeclarados)) camposAtualizar.itens_declarados = itensDeclarados;

        const { data, error } = await supabase
            .from('reservas')
            .update(camposAtualizar)
            .eq('id', Number(id))
            .select('id');

        if (error) throw error;
        return data ? data.length : 0;
    }

    static async deletar(id) {
        const { data, error } = await supabase
            .from('reservas')
            .delete()
            .eq('id', Number(id))
            .select('id');

        if (error) throw error;
        return data ? data.length : 0;
    }

    static async cancelar(id) {
        const { data, error } = await supabase
            .from('reservas')
            .update({ status: 'CANCELADO' })
            .eq('id', Number(id))
            .select('id');

        if (error) throw error;
        return data ? data.length : 0;
    }

    static async listarDisponibilidade30Dias() {
        const inicioHoje = new Date();
        inicioHoje.setHours(0, 0, 0, 0);
        const hojeISO = inicioHoje.toISOString();
        const limiteISO = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

        const { data, error } = await supabase
            .from('reservas')
            .select('*, salas(nome)')
            .gte('inicio', hojeISO)
            .lte('inicio', limiteISO)
            .neq('status', 'CANCELADO')
            .order('inicio', { ascending: true });

        if (error) throw error;

        return (data || []).map(({ salas, ...reserva }) => ({
            ...reserva,
            nomeSala: salas?.nome || null
        }));
    }
}

module.exports = ReservaModel;