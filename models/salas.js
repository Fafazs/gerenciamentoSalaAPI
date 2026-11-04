// models/salas.js
const supabase = require('../config/database');

class SalaModel {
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

    static async criar({ nome, capacidade, recursos = [] }) {
        const payload = { nome, capacidade: Number(capacidade) };
        if (recursos && recursos.length > 0) payload.recursos = recursos;

        const { data, error } = await supabase
            .from('salas')
            .insert([payload])
            .select('*')
            .single();

        if (error) throw error;

        // Opcional: Cria expediente padrão (Seg a Sex, 08h às 18h) se a tabela horarios_funcionamento existir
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

    static async atualizar(id, { nome, capacidade, ativa }) {
        const campos = {};
        if (nome !== undefined) campos.nome = nome;
        if (capacidade !== undefined) campos.capacidade = Number(capacidade);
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