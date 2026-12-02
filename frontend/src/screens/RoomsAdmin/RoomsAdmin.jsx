// src/screens/RoomsAdmin/RoomsAdmin.jsx
import { useEffect, useState } from 'react';
import { AppLayout } from '../../components/layout/AppLayout';
import { SalaModal } from '../../components/modals/SalaModal';
import { salaService } from '../../services/salaService';
import styles from './RoomsAdmin.module.css';

export function RoomsAdmin() {
  const [salas, setSalas] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSala, setEditingSala] = useState(null);
  const [error, setError] = useState('');

  const loadSalas = async () => {
    const data = await salaService.listar();
    setSalas(data);
  };

  useEffect(() => {
    loadSalas();
  }, []);

  const handleSave = async (payload) => {
    if (payload.id) {
      await salaService.atualizar(payload.id, payload);
    } else {
      await salaService.criar(payload);
    }
    await loadSalas();
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await salaService.deletar(id);
      await loadSalas();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AppLayout pageTitle="Gerenciar Salas">
      <div className={styles.header}>
        <div>
          <h1>Salas e Laboratórios</h1>
          <p>Adicione, edite ou remova espaços disponíveis para agendamento.</p>
        </div>
        <button
          className={styles.primaryBtn}
          onClick={() => {
            setEditingSala(null);
            setModalOpen(true);
          }}
        >
          + Nova Sala
        </button>
      </div>

      {error && (
        <p style={{ color: 'var(--danger-text)', marginBottom: '1rem', fontSize: '0.9rem' }}>
          {error}
        </p>
      )}

      <div className={styles.grid}>
        {salas.map((sala) => (
          <div key={sala.id} className={styles.card}>
            <div>
              <h3>{sala.nome}</h3>
              <p className={styles.meta}>
                Capacidade: {sala.capacidade} pessoas · {sala.ativa === false ? 'Inativa' : 'Ativa'}
              </p>
              <div className={styles.tags}>
                {(sala.recursos || []).map((rec, i) => (
                  <span key={i} className={styles.tag}>{rec}</span>
                ))}
              </div>
            </div>

            <div className={styles.actions}>
              <button
                className={styles.btn}
                onClick={() => {
                  setEditingSala(sala);
                  setModalOpen(true);
                }}
              >
                Editar
              </button>
              <button
                className={`${styles.btn} ${styles.btnDanger}`}
                onClick={() => handleDelete(sala.id)}
              >
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>

      <SalaModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialData={editingSala}
        onSubmit={handleSave}
      />
    </AppLayout>
  );
}