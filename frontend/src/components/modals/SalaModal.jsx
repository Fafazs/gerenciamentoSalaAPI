// src/components/modals/SalaModal.jsx
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import styles from './FormFields.module.css';

const CATEGORIAS_SALAS = [
  { value: 'LABORATORIO', label: 'Laboratório', sugestao: 'Bancada técnica, Kit de componentes, Osciloscópio, Ar-condicionado' },
  { value: 'INFORMATICA', label: 'Laboratório de Informática', sugestao: '25 Computadores, Projetor, Quadro Branco, Ar-condicionado, Wi-Fi Dedicado' },
  { value: 'SALA_ESTUDOS', label: 'Sala de Estudos', sugestao: 'Mesas em grupo, Quadro Branco, Tomadas individuais, Ar-condicionado' },
  { value: 'AUDITORIO', label: 'Auditório', sugestao: 'Sistema de Som, Microfones, Projetor 4K, Palco, Ar-condicionado' },
  { value: 'REUNIAO', label: 'Sala de Reunião', sugestao: 'TV Smart, Webcam Conferência, Mesa de Reunião, Ar-condicionado' },
];

export function SalaModal({ open, onClose, initialData, onSubmit }) {
  const isEditing = Boolean(initialData?.id);
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('SALA_ESTUDOS');
  const [capacidade, setCapacidade] = useState(30);
  const [recursosText, setRecursosText] = useState('');
  const [ativa, setAtiva] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setNome(initialData?.nome || '');
    setCategoria(initialData?.categoria || 'SALA_ESTUDOS');
    setCapacidade(initialData?.capacidade || 30);
    setRecursosText((initialData?.recursos || []).join(', '));
    setAtiva(initialData?.ativa ?? true);
  }, [open, initialData]);

  const handleCategoriaChange = (novaCategoria) => {
    setCategoria(novaCategoria);
    if (!isEditing && !recursosText.trim()) {
      const cat = CATEGORIAS_SALAS.find((c) => c.value === novaCategoria);
      if (cat) setRecursosText(cat.sugestao);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const recursos = recursosText
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);
      await onSubmit({
        id: initialData?.id,
        nome,
        categoria,
        capacidade: Number(capacidade),
        recursos,
        ativa,
      });
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Modal open={open} title={isEditing ? 'Editar Sala' : 'Nova Sala / Laboratório'} onClose={onClose}>
      <form className={styles.form} onSubmit={handleSubmit}>
        {error && <div className={styles.error}>{error}</div>}

        <div className={styles.field}>
          <label>Categoria do Espaço</label>
          <select value={categoria} onChange={(e) => handleCategoriaChange(e.target.value)}>
            {CATEGORIAS_SALAS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label>Nome da Sala</label>
          <input required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Lab de Informática 02" />
        </div>

        <div className={styles.field}>
          <label>Capacidade (pessoas)</label>
          <input type="number" min={1} required value={capacidade} onChange={(e) => setCapacidade(e.target.value)} />
        </div>

        <div className={styles.field}>
          <label>Equipamentos específicos (separados por vírgula)</label>
          <input
            value={recursosText}
            onChange={(e) => setRecursosText(e.target.value)}
            placeholder="Projetor, Ar-condicionado, 20 PCs"
          />
        </div>

        {isEditing && (
          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.88rem' }}>
            <input type="checkbox" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} />
            Sala ativa para agendamentos
          </label>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.secondaryBtn} onClick={onClose}>Cancelar</button>
          <button type="submit" className={styles.primaryBtn}>Salvar</button>
        </div>
      </form>
    </Modal>
  );
}