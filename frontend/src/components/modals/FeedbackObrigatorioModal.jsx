// src/components/modals/FeedbackObrigatorioModal.jsx
import { useCallback, useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { httpClient } from '../../api/httpClient';
import { useAuth } from '../../services/AuthContext';
import styles from './FormFields.module.css';

const CATEGORIAS_PROBLEMA = [
  { value: 'ATRASO', label: 'Me atrasei e perdi o horário' },
  { value: 'NAO_COMPARECEU', label: 'Não pude comparecer' },
  { value: 'EQUIPAMENTO_QUEBRADO', label: 'Equipamento da sala com defeito' },
  { value: 'SALA_OCUPADA', label: 'Sala estava ocupada por outra pessoa' },
  { value: 'MANUTENCAO_IMPREVISTA', label: 'Problema estrutural / manutenção' },
  { value: 'OUTRO', label: 'Outro motivo' },
];

export function FeedbackObrigatorioModal() {
  const { user, refreshUser } = useAuth();
  const [pendentes, setPendentes] = useState([]);
  const [deuCerto, setDeuCerto] = useState(null);
  const [nota, setNota] = useState(5);
  const [categoriaProblema, setCategoriaProblema] = useState('ATRASO');
  const [justificativa, setJustificativa] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const carregarPendentes = useCallback(async () => {
    if (!user) return;
    try {
      const res = await httpClient('/reservas/pendentes-feedback');
      setPendentes(res.pendentes || []);
    } catch {
      // ignora silenciosamente se offline
    }
  }, [user]);

  useEffect(() => {
    carregarPendentes();
  }, [carregarPendentes]);

  const atual = pendentes[0];
  if (!atual) return null;

  const dataFmt = new Date(atual.inicio).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' });
  const horaIni = new Date(atual.inicio).toLocaleTimeString('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit' });
  const horaFim = new Date(atual.fim).toLocaleTimeString('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (deuCerto === null) {
      setError('Selecione se deu certo utilizar o espaço.');
      return;
    }

    setSubmitting(true);
    try {
      await httpClient(`/reservas/${atual.id}/feedback`, {
        method: 'POST',
        body: JSON.stringify({
          deuCerto,
          nota: deuCerto ? nota : null,
          categoriaProblema: deuCerto ? null : categoriaProblema,
          justificativa,
        }),
      });

      setDeuCerto(null);
      setNota(5);
      setJustificativa('');
      await refreshUser();
      await carregarPendentes();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        zIndex: 100,
      }}
    >
      <div
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          width: '100%',
          maxWidth: '480px',
          padding: '1.5rem',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.4rem' }}>
          Confirmação de Uso Obrigatória ({pendentes.length} pendente{pendentes.length > 1 ? 's' : ''})
        </h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Sua reserva <strong>{atual.titulo}</strong> na sala <strong>{atual.nomeSala}</strong> ({dataFmt}, {horaIni} às {horaFim}) já encerrou. Deu certo utilizar o espaço?
        </p>

        <form className={styles.form} onSubmit={handleSubmit}>
          {error && <div className={styles.error}>{error}</div>}

          <div className={styles.row}>
            <button
              type="button"
              onClick={() => setDeuCerto(true)}
              style={{
                padding: '0.65rem',
                borderRadius: 'var(--radius-sm)',
                border: deuCerto === true ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                background: deuCerto === true ? 'var(--bg-subtle)' : 'transparent',
                color: 'var(--text-primary)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Sim, deu certo
            </button>
            <button
              type="button"
              onClick={() => setDeuCerto(false)}
              style={{
                padding: '0.65rem',
                borderRadius: 'var(--radius-sm)',
                border: deuCerto === false ? '2px solid var(--danger-text)' : '1px solid var(--border-color)',
                background: deuCerto === false ? 'var(--danger-bg)' : 'transparent',
                color: deuCerto === false ? 'var(--danger-text)' : 'var(--text-primary)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Não deu certo
            </button>
          </div>

          {deuCerto === true && (
            <>
              <div className={styles.field}>
                <label>Avalie o espaço e os equipamentos (1 a 5)</label>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      type="button"
                      key={n}
                      onClick={() => setNota(n)}
                      style={{
                        padding: '0.45rem 0.75rem',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-color)',
                        background: nota >= n ? 'var(--primary)' : 'transparent',
                        color: nota >= n ? 'var(--text-inverse)' : 'var(--text-primary)',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem',
                      }}
                    >
                      <Star size={14} /> {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.field}>
                <label>Comentário (opcional)</label>
                <textarea
                  rows={2}
                  placeholder="Tudo funcionando perfeitamente..."
                  value={justificativa}
                  onChange={(e) => setJustificativa(e.target.value)}
                />
              </div>
            </>
          )}

          {deuCerto === false && (
            <>
              <div className={styles.field}>
                <label>O que aconteceu?</label>
                <select
                  value={categoriaProblema}
                  onChange={(e) => setCategoriaProblema(e.target.value)}
                >
                  {CATEGORIAS_PROBLEMA.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label>Justificativa detalhada (obrigatória)</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Explique o ocorrido para registro ou futura análise de abono pela diretoria..."
                  value={justificativa}
                  onChange={(e) => setJustificativa(e.target.value)}
                />
              </div>
            </>
          )}

          <div className={styles.actions}>
            <button type="submit" className={styles.primaryBtn} disabled={submitting || deuCerto === null}>
              {submitting ? 'Enviando...' : 'Enviar Resposta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}