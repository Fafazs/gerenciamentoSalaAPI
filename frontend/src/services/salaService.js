import { httpClient } from '../api/httpClient';

export const salaService = {
  async listar() {
    const res = await httpClient('/salas');
    return res.dados || [];
  },

  async criar({ nome, categoria = 'SALA_ESTUDOS', capacidade, recursos = [] }) {
    return httpClient('/salas', {
      method: 'POST',
      body: JSON.stringify({ nome, categoria, capacidade: Number(capacidade), recursos }),
    });
  },

  async atualizar(id, { nome, categoria, capacidade, recursos, ativa }) {
    return httpClient(`/salas/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        nome,
        categoria,
        capacidade: Number(capacidade),
        recursos,
        ativa,
      }),
    });
  },

  async deletar(id) {
    return httpClient(`/salas/${id}`, { method: 'DELETE' });
  },
};