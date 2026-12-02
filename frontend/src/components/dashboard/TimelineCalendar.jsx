// src/components/dashboard/TimelineCalendar.jsx
import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { httpClient } from '../../api/httpClient';
import styles from './TimelineCalendar.module.css';

const DIAS_SEMANA_LABEL = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function isWeekend(dateStr) {
  if (!dateStr) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 || dow === 6;
}

function getRangePeriodo(dateStr, viewMode) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));

  if (viewMode === 'week') {
    const day = base.getUTCDay();
    const start = new Date(base);
    start.setUTCDate(base.getUTCDate() - day);
    const end = new Date(start);
    end.setUTCDate(start.getUTCDate() + 6);
    return {
      inicio: start.toISOString().slice(0, 10),
      fim: end.toISOString().slice(0, 10),
    };
  }

  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 0));
  return {
    inicio: start.toISOString().slice(0, 10),
    fim: end.toISOString().slice(0, 10),
  };
}

export function TimelineCalendar({
  date,
  onDateChange,
  cronograma,
  loading,
  currentUserEmail,
  onlyMine,
  onSelectSlot,
}) {
  const [viewMode, setViewMode] = useState('day'); // 'day' | 'week' | 'month'
  const [periodoData, setPeriodoData] = useState({});
  const [loadingPeriodo, setLoadingPeriodo] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mesReferencia, setMesReferencia] = useState(() => date.slice(0, 7)); // 'YYYY-MM'
  const pickerRef = useRef(null);

  useEffect(() => {
    if (date) setMesReferencia(date.slice(0, 7));
  }, [date]);

  useEffect(() => {
    if (!pickerOpen) return;
    function handleClickOutside(e) {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setPickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [pickerOpen]);

  useEffect(() => {
    let cancelled = false;

    async function fetchPeriodo() {
      setLoadingPeriodo(true);
      try {
        const rangeMode = viewMode === 'day' ? 'month' : viewMode;
        const { inicio, fim } = getRangePeriodo(date, rangeMode);
        const res = await httpClient(`/reservas/cronograma-periodo?inicio=${inicio}&fim=${fim}`);
        if (!cancelled) setPeriodoData(res.dias || {});
      } catch (err) {
        console.error('Erro ao carregar período:', err.message);
      } finally {
        if (!cancelled) setLoadingPeriodo(false);
      }
    }

    fetchPeriodo();
    return () => {
      cancelled = true;
    };
  }, [date, viewMode, cronograma]);

  const formatarDataBR = (dateStr) => {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  };

  const mudarMes = (delta) => {
    const [y, m] = mesReferencia.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    const novoMes = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    setMesReferencia(novoMes);
  };

  const renderSeletorData = () => {
    const [anoRef, mesRef] = mesReferencia.split('-').map(Number);
    const nomeMes = new Date(Date.UTC(anoRef, mesRef - 1, 1)).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const primeiroDia = new Date(Date.UTC(anoRef, mesRef - 1, 1)).getUTCDay();
    const totalDias = new Date(Date.UTC(anoRef, mesRef, 0)).getUTCDate();
    const hojeStr = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const diasGrid = [];
    for (let i = 0; i < primeiroDia; i++) diasGrid.push(null);
    for (let d = 1; d <= totalDias; d++) {
      diasGrid.push(`${anoRef}-${String(mesRef).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }

    return (
      <div className={styles.dateWrapper} ref={pickerRef}>
        <button
          type="button"
          className={styles.dateTrigger}
          onClick={() => setPickerOpen((prev) => !prev)}
          title="Clique em qualquer lugar para escolher a data"
        >
          <span>{formatarDataBR(date)}</span>
          <Calendar size={16} />
        </button>

        {pickerOpen && (
          <div className={styles.calendarPopover}>
            <div className={styles.popoverHeader}>
              <button
                type="button"
                className={styles.popoverNavBtn}
                onClick={() => mudarMes(-1)}
                aria-label="Mês anterior"
              >
                <ChevronLeft size={15} />
              </button>
              <span className={styles.popoverTitle}>{nomeMes}</span>
              <button
                type="button"
                className={styles.popoverNavBtn}
                onClick={() => mudarMes(1)}
                aria-label="Próximo mês"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            <div className={styles.popoverWeekdays}>
              {DIAS_SEMANA_LABEL.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className={styles.popoverDays}>
              {diasGrid.map((diaStr, idx) => {
                if (!diaStr) return <span key={`vazio-${idx}`} />;

                const weekend = isWeekend(diaStr);
                const temFeriado = (periodoData[diaStr]?.bloqueios || []).some(
                  (b) => b.tipo === 'FERIADO'
                );
                const isSelected = diaStr === date;

                const classes = [styles.popoverDayBtn];
                if (temFeriado) classes.push(styles.popoverDayHoliday);
                else if (weekend) classes.push(styles.popoverDayWeekend);
                if (isSelected) classes.push(styles.popoverDaySelected);

                return (
                  <button
                    type="button"
                    key={diaStr}
                    className={classes.join(' ')}
                    onClick={() => {
                      onDateChange(diaStr);
                      setPickerOpen(false);
                    }}
                    title={
                      temFeriado
                        ? 'Feriado'
                        : weekend
                        ? 'Fim de semana (sem agendamento)'
                        : diaStr
                    }
                  >
                    {Number(diaStr.slice(8, 10))}
                  </button>
                );
              })}
            </div>

            <div className={styles.popoverFooter}>
              <span>FDS cinza · Feriado vermelho</span>
              <button
                type="button"
                className={styles.popoverTodayBtn}
                onClick={() => {
                  onDateChange(hojeStr);
                  setMesReferencia(hojeStr.slice(0, 7));
                  setPickerOpen(false);
                }}
              >
                Hoje
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const feriadosDoDiaAtual = (periodoData[date]?.bloqueios || []).filter((b) => b.tipo === 'FERIADO');
  const bloqueiosDoDiaAtual = periodoData[date]?.bloqueios || [];
  const diaAtualIndisponivel = isWeekend(date) || bloqueiosDoDiaAtual.length > 0;

  const renderSemana = () => {
    const { inicio } = getRangePeriodo(date, 'week');
    const [y, m, d] = inicio.split('-').map(Number);
    const diasSemana = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(Date.UTC(y, m - 1, d + i));
      return dt.toISOString().slice(0, 10);
    });

    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '0.6rem' }}>
        {diasSemana.map((diaStr, idx) => {
          const info = periodoData[diaStr] || { reservas: [], bloqueios: [] };
          const reservasDia = onlyMine
            ? info.reservas.filter((r) => r.responsavel === currentUserEmail)
            : info.reservas;
          const isSelected = diaStr === date;
          const weekend = isWeekend(diaStr);
          const temFeriado = info.bloqueios.some((b) => b.tipo === 'FERIADO');

          const bgDia = temFeriado
            ? 'rgba(239, 68, 68, 0.12)'
            : weekend
            ? 'rgba(148, 163, 184, 0.18)'
            : 'var(--bg-subtle)';

          const borderDia = isSelected
            ? '2px solid var(--primary)'
            : temFeriado
            ? '1px solid var(--danger-text)'
            : '1px solid var(--border-color)';

          return (
            <div
              key={diaStr}
              onClick={() => {
                onDateChange(diaStr);
                setViewMode('day');
              }}
              style={{
                border: borderDia,
                borderRadius: 'var(--radius-sm)',
                padding: '0.6rem',
                minHeight: '150px',
                cursor: 'pointer',
                background: bgDia,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.45rem' }}>
                <span>{DIAS_SEMANA_LABEL[idx]}</span>
                <span>{diaStr.slice(8, 10)}/{diaStr.slice(5, 7)}</span>
              </div>

              {temFeriado && (
                <div
                  style={{
                    fontSize: '0.68rem',
                    padding: '0.22rem 0.4rem',
                    borderRadius: '4px',
                    background: 'var(--danger-bg)',
                    color: 'var(--danger-text)',
                    marginBottom: '0.35rem',
                    fontWeight: 700,
                  }}
                >
                  Feriado
                </div>
              )}

              {weekend && !temFeriado && (
                <div
                  style={{
                    fontSize: '0.68rem',
                    padding: '0.22rem 0.4rem',
                    borderRadius: '4px',
                    background: 'rgba(100, 116, 139, 0.2)',
                    color: 'var(--text-secondary)',
                    marginBottom: '0.35rem',
                    fontWeight: 600,
                  }}
                >
                  Fim de semana
                </div>
              )}

              {info.bloqueios
                .filter((b) => b.tipo !== 'FERIADO')
                .map((b) => (
                  <div
                    key={`b-${b.id}`}
                    style={{
                      fontSize: '0.7rem',
                      padding: '0.25rem 0.4rem',
                      borderRadius: '4px',
                      background: 'var(--danger-bg)',
                      color: 'var(--danger-text)',
                      marginBottom: '0.35rem',
                      fontWeight: 600,
                    }}
                  >
                    {b.tipo}
                  </div>
                ))}

              {reservasDia.length === 0 ? (
                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {weekend || temFeriado ? 'Sem agendamento' : 'Sem reservas'}
                </span>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {reservasDia.map((r) => {
                    const isMine = r.responsavel === currentUserEmail;
                    return (
                      <div
                        key={r.id}
                        style={{
                          fontSize: '0.72rem',
                          padding: '0.35rem',
                          borderRadius: '4px',
                          background: isMine ? 'var(--accent-blue)' : 'var(--primary)',
                          color: '#fff',
                        }}
                      >
                        <strong style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {r.titulo}
                        </strong>
                        <span>{r.nomeSala} · {r.horario}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderMes = () => {
    const [y, m] = date.split('-').map(Number);
    const primeiroDiaSemana = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const totalDiasMes = new Date(Date.UTC(y, m, 0)).getUTCDate();

    const celulas = [];
    for (let i = 0; i < primeiroDiaSemana; i++) celulas.push(null);
    for (let dia = 1; dia <= totalDiasMes; dia++) {
      celulas.push(`${y}-${String(m).padStart(2, '0')}-${String(dia).padStart(2, '0')}`);
    }

    return (
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.35rem', marginBottom: '0.35rem', textAlign: 'center', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
          {DIAS_SEMANA_LABEL.map((d) => <div key={d}>{d}</div>)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.35rem' }}>
          {celulas.map((diaStr, idx) => {
            if (!diaStr) return <div key={`empty-${idx}`} />;
            const info = periodoData[diaStr] || { reservas: [], bloqueios: [] };
            const reservasDia = onlyMine
              ? info.reservas.filter((r) => r.responsavel === currentUserEmail)
              : info.reservas;
            const minhasCount = info.reservas.filter((r) => r.responsavel === currentUserEmail).length;
            const isSelected = diaStr === date;
            const weekend = isWeekend(diaStr);
            const temFeriado = info.bloqueios.some((b) => b.tipo === 'FERIADO');

            const bgCell = temFeriado
              ? 'rgba(239, 68, 68, 0.12)'
              : weekend
              ? 'rgba(148, 163, 184, 0.18)'
              : reservasDia.length > 0
              ? 'var(--bg-subtle)'
              : 'transparent';

            const borderCell = isSelected
              ? '2px solid var(--primary)'
              : temFeriado
              ? '1px solid var(--danger-text)'
              : '1px solid var(--border-color)';

            return (
              <button
                type="button"
                key={diaStr}
                onClick={() => {
                  onDateChange(diaStr);
                  setViewMode('day');
                }}
                style={{
                  minHeight: '76px',
                  padding: '0.45rem',
                  borderRadius: 'var(--radius-sm)',
                  border: borderCell,
                  background: bgCell,
                  color: 'var(--text-primary)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{Number(diaStr.slice(8, 10))}</span>
                  {temFeriado ? (
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--danger-text)' }}>Feriado</span>
                  ) : weekend ? (
                    <span style={{ fontSize: '0.62rem', fontWeight: 600, color: 'var(--text-secondary)' }}>FDS</span>
                  ) : null}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {info.bloqueios.filter((b) => b.tipo !== 'FERIADO').length > 0 && (
                    <span style={{ fontSize: '0.68rem', color: 'var(--danger-text)', fontWeight: 600 }}>
                      Bloqueado
                    </span>
                  )}
                  {reservasDia.length > 0 && (
                    <span style={{ fontSize: '0.68rem', fontWeight: 600, color: minhasCount > 0 ? 'var(--accent-blue)' : 'var(--text-secondary)' }}>
                      {reservasDia.length} reserva{reservasDia.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section className={styles.card}>
      <div className={styles.header}>
        <div>
          <h3>
            {viewMode === 'day' && 'Cronograma Diário das Salas'}
            {viewMode === 'week' && 'Agenda Semanal'}
            {viewMode === 'month' && 'Calendário Mensal'}
          </h3>
          <p className={styles.subtitle}>
            {viewMode === 'day'
              ? 'Clique em um bloco livre para agendar ou em uma reserva para gerenciar.'
              : 'Clique em qualquer dia para abrir os horários detalhados das salas.'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
            {[
              { key: 'day', label: 'Dia' },
              { key: 'week', label: 'Semana' },
              { key: 'month', label: 'Mês' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setViewMode(tab.key)}
                style={{
                  border: 'none',
                  padding: '0.4rem 0.7rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: viewMode === tab.key ? 'var(--primary)' : 'transparent',
                  color: viewMode === tab.key ? 'var(--text-inverse)' : 'var(--text-secondary)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {renderSeletorData()}
        </div>
      </div>

      {viewMode !== 'day' ? (
        loadingPeriodo ? <p className={styles.subtitle}>Carregando agenda...</p> : viewMode === 'week' ? renderSemana() : renderMes()
      ) : loading ? (
        <p className={styles.subtitle}>Carregando cronograma...</p>
      ) : diaAtualIndisponivel ? (
        <div
          style={{
            padding: '1.15rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--danger-bg)',
            color: 'var(--danger-text)',
            fontSize: '0.88rem',
            fontWeight: 500,
          }}
        >
          {feriadosDoDiaAtual.length > 0
            ? `Não é possível agendar neste dia (Feriado): ${feriadosDoDiaAtual[0].motivo}`
            : isWeekend(date)
            ? 'Não é possível realizar agendamentos aos finais de semana (sábado e domingo).'
            : `Não é possível agendar neste dia (${bloqueiosDoDiaAtual[0]?.tipo}): ${bloqueiosDoDiaAtual[0]?.motivo}`}
        </div>
      ) : !cronograma?.salas?.length ? (
        <p className={styles.subtitle}>Nenhuma sala disponível para esta data.</p>
      ) : (
        <div className={styles.roomList}>
          {cronograma.salas.map((sala) => (
            <div key={sala.salaId} className={styles.roomRow}>
              <div className={styles.roomMeta}>
                <div>
                  <strong>{sala.nomeSala}</strong>
                  {sala.categoria && (
                    <span style={{ marginLeft: '0.5rem', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                      ({sala.categoria})
                    </span>
                  )}
                </div>
                <span className={styles.occupancyBadge}>
                  {sala.metricas?.taxaOcupacaoPercentual ?? 0}% ocupado
                </span>
              </div>

              <div className={styles.slotsGrid}>
                {sala.agenda.map((bloco, idx) => {
                  const reserva = bloco.reservas?.[0];
                  const isMine = reserva?.responsavel === currentUserEmail;

                  if (bloco.bloqueio) {
                    return (
                      <div
                        key={idx}
                        className={styles.slot}
                        style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)', cursor: 'not-allowed' }}
                        title={`${bloco.bloqueio.tipo}: ${bloco.bloqueio.motivo}`}
                      >
                        <span>{bloco.blocoHorario}</span>
                        <span className={styles.slotTitle}>Bloqueado</span>
                      </div>
                    );
                  }

                  if (onlyMine && reserva && !isMine) {
                    return (
                      <div key={idx} className={`${styles.slot} ${styles.free}`} style={{ opacity: 0.45 }}>
                        <span>{bloco.blocoHorario}</span>
                        <span className={styles.slotTitle}>Outro usuário</span>
                      </div>
                    );
                  }

                  const slotClass = !reserva
                    ? styles.free
                    : isMine
                    ? styles.slotMine
                    : styles.busy;

                  return (
                    <button
                      type="button"
                      key={idx}
                      className={`${styles.slot} ${slotClass}`}
                      onClick={() => onSelectSlot({ sala, bloco, reserva })}
                      title={reserva ? `${reserva.titulo} (${reserva.responsavel})` : 'Horário livre'}
                    >
                      <span>{bloco.blocoHorario}</span>
                      <span className={styles.slotTitle}>
                        {reserva ? reserva.titulo : 'Livre'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}