// models/salas.js
const supabase = require('../config/database');

const CATEGORIAS_VALIDAS = ['LABORATORIO', 'INFORMATICA', 'SALA_ESTUDOS', 'AUDITORIO', 'REUNIAO'];

class SalaModel {
    static normalizarCategoria(categoria) {
        if (!categoria || typeof categoria !== 'string') return 'SALA_ESTUDOS';
        const upper = categoria.trim().toUpperCase();
        return CATEGORIAS_VALIDAS.includes(upper) ? upper : 'SALA_ESTUDOS';
    }

    static normalizarRecursos(recursos) {
        if (!Array.isArray(recursos)) return [];
        return [...new Set(recursos.map(r => String(r).trim()).filter(Boolean))];
    }

    static async listarTodas() {
        const { data, error } = await supabase
            .from('salas')
            .select('*')
            .order('id', { ascending: true });

        if (error) throw error;
        return data || [];
    }

    static async buscarPorId(id) {
        const { data, error } = await supabase
            .from('salas')
            .select('*')
            .eq('id', Number(id))
            .maybeSingle();

        if (error) throw error;
        return data;
    }

    static async criar({ nome, categoria = 'SALA_ESTUDOS', capacidade, recursos = [] }) {
        const categoriaFinal = SalaModel.normalizarCategoria(categoria);
        const recursosFinal = SalaModel.normalizarRecursos(recursos);

        const payload = {
            nome,
            categoria: categoriaFinal,
            capacidade: Number(capacidade),
            recursos: recursosFinal
        };

        const { data, error } = await supabase
            .from('salas')
            .insert([payload])
            .select('*')
            .single();

        if (error) throw error;

        // Cria expediente padrão (Seg a Sex, 08h às 18h) caso a tabela horarios_funcionamento exista
        try {
            const horariosPadrao = [1, 2, 3, 4, 5].map(dia => ({
                salaId: data.id,
                diaSemana: dia,
                horaAbertura: '08:00:00',
                horaFechamento: '18:00:00'
            }));
            await supabase.from('horarios_funcionamento').insert(horariosPadrao);
        } catch (err) {
            // Ignora silenciosamente se a tabela não for usada
        }

        return data.id;
    }

    static async atualizar(id, { nome, categoria, capacidade, recursos, ativa }) {
        const campos = {};
        if (nome !== undefined) campos.nome = nome;
        if (categoria !== undefined) campos.categoria = SalaModel.normalizarCategoria(categoria);
        if (capacidade !== undefined) campos.capacidade = Number(capacidade);
        if (recursos !== undefined) campos.recursos = SalaModel.normalizarRecursos(recursos);
        if (ativa !== undefined) campos.ativa = Boolean(ativa);

        const { data, error } = await supabase
            .from('salas')
            .update(campos)
            .eq('id', Number(id))
            .select('*')
            .maybeSingle();

        if (error) throw error;
        return data;
    }

    static async deletar(id) {
        const { data, error } = await supabase
            .from('salas')
            .delete()
            .eq('id', Number(id))
            .select('id');

        if (error) throw error;
        return data ? data.length : 0;
    }
}

module.exports = SalaModel;