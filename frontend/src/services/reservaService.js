import { httpClient } from '../api/httpClient';

export const reservaService = {
  async listarTodas() {
    const res = await httpClient('/reservas');
    return res.resumo_reservas || [];
  },

  async obterCronograma(dataYYYYMMDD) {
    return httpClient(`/reservas/cronograma?data=${dataYYYYMMDD}`);
  },

  async listarDisponibilidade() {
    const res = await httpClient('/reservas/disponibilidade');
    return res.proximosAgendamentos || [];
  },

  async criar(payload) {
    return httpClient('/reservas', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async atualizar(id, payload) {
    return httpClient(`/reservas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async cancelar(id) {
    return httpClient(`/reservas/${id}/cancelar`, { method: 'PATCH' });
  },

  async deletar(id) {
    return httpClient(`/reservas/${id}`, { method: 'DELETE' });
  },
};