// src/components/modals/ReservaModal.jsx
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import styles from './FormFields.module.css';
import { DatePickerField } from '../ui/DatePickerField';
const ITEM_APENAS_ESPACO = 'Apenas espaço físico / mesas';

export function ReservaModal({
  open,
  onClose,
  salas,
  initialData,
  onSubmit,
  onCancelBooking,
  onDeleteBooking,
  onDateChange,
}) {
  const isEditing = Boolean(initialData?.id);
  const [form, setForm] = useState({
    salaId: '',
    titulo: '',
    descricao: '',
    data: '',
    horaInicio: '08:00',
    horaFim: '09:00',
  });
  const [itensDeclarados, setItensDeclarados] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const salaSelecionada = salas.find((s) => String(s.id) === String(form.salaId));
  const opcoesEquipamentos = [
    ...(salaSelecionada?.recursos || []),
    ITEM_APENAS_ESPACO,
  ];

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm({
      salaId: initialData?.salaId || salas[0]?.id || '',
      titulo: initialData?.titulo || '',
      descricao: initialData?.descricao || '',
      data: initialData?.data || new Date().toISOString().slice(0, 10),
      horaInicio: initialData?.horaInicio || '08:00',
      horaFim: initialData?.horaFim || '09:00',
    });
    setItensDeclarados(initialData?.itensDeclarados || []);
  }, [open, initialData, salas]);

  const handleSalaChange = (novaSalaId) => {
    setForm({ ...form, salaId: novaSalaId });
    setItensDeclarados([]); // limpa itens da sala anterior para evitar item inválido
  };

  const handleDataChange = (novaData) => {
    setForm((prev) => ({ ...prev, data: novaData }));
    if (novaData && typeof onDateChange === 'function') {
      onDateChange(novaData);
    }
  };

  const toggleItem = (item) => {
    setItensDeclarados((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const isFimDeSemana = (dateStr) => {
    if (!dateStr) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const dia = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return dia === 0 || dia === 6;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (isFimDeSemana(form.data)) {
      setError('Não é possível agendar aos finais de semana (sábado e domingo).');
      return;
    }

    if (itensDeclarados.length === 0) {
      setError('Selecione obrigatoriamente ao menos um equipamento ou item que pretende usar.');
      return;
    }

    setSubmitting(true);
    try {
      const inicio = `${form.data}T${form.horaInicio}:00-03:00`;
      const fim = `${form.data}T${form.horaFim}:00-03:00`;
      await onSubmit({
        id: initialData?.id,
        salaId: Number(form.salaId),
        titulo: form.titulo,
        descricao: form.descricao,
        itensDeclarados,
        inicio,
        fim,
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title={isEditing ? 'Editar Reserva' : 'Nova Reserva'} onClose={onClose}>
      <form className={styles.form} onSubmit={handleSubmit}>
        {error && <div className={styles.error}>{error}</div>}

        <div className={styles.field}>
          <label>Sala / Laboratório</label>
          <select
            required
            value={form.salaId}
            onChange={(e) => handleSalaChange(e.target.value)}
          >
            {salas.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome} {s.categoria ? `[${s.categoria}]` : ''} · Cap: {s.capacidade}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label>Itens / Equipamentos que pretende utilizar (obrigatório)*</label>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
              padding: '0.65rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-subtle)',
              maxHeight: '140px',
              overflowY: 'auto',
            }}
          >
            {opcoesEquipamentos.map((item) => (
              <label
                key={item}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={itensDeclarados.includes(item)}
                  onChange={() => toggleItem(item)}
                />
                <span>{item}</span>
              </label>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <label>Título da Reserva</label>
          <input
            required
            placeholder="Ex: Aula de Redes / Defesa de TCC"
            value={form.titulo}
            onChange={(e) => setForm({ ...form, titulo: e.target.value })}
          />
        </div>


        <div className={styles.field}>
          <label>Data</label>
          <DatePickerField
            value={form.data}
            onChange={handleDataChange}
            title="Clique para escolher a data da reserva"
          />
        </div>


        <div className={styles.row}>
          <div className={styles.field}>
            <label>Início</label>
            <input
              type="time"
              required
              value={form.horaInicio}
              onChange={(e) => setForm({ ...form, horaInicio: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label>Fim</label>
            <input
              type="time"
              required
              value={form.horaFim}
              onChange={(e) => setForm({ ...form, horaFim: e.target.value })}
            />
          </div>
        </div>

        <div className={styles.field}>
          <label>Descrição (opcional)</label>
          <textarea
            rows={2}
            value={form.descricao}
            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
          />
        </div>

        <div className={styles.actions}>
          {isEditing && (
            <>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => onCancelBooking(initialData.id)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={() => onDeleteBooking(initialData.id)}
              >
                Excluir
              </button>
            </>
          )}
          <button type="submit" className={styles.primaryBtn} disabled={submitting}>
            {submitting ? 'Salvando...' : isEditing ? 'Atualizar' : 'Confirmar Reserva'}
          </button>
        </div>
      </form>
    </Modal>
  );
}