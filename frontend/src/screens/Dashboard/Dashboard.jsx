// src/screens/Dashboard/Dashboard.jsx
import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, DoorOpen, Clock, BarChart3 } from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { TimelineCalendar } from '../../components/dashboard/TimelineCalendar';
import { ReservaModal } from '../../components/modals/ReservaModal';
import { reservaService } from '../../services/reservaService';
import { salaService } from '../../services/salaService';
import { useAuth } from '../../services/AuthContext';
import styles from './Dashboard.module.css';

const ITENS_POR_PAGINA = 20;

export function Dashboard() {
  const { user, isAdmin } = useAuth();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [onlyMine, setOnlyMine] = useState(false);

  const [salas, setSalas] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [cronograma, setCronograma] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReserva, setSelectedReserva] = useState(null);

  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [expandido, setExpandido] = useState(false);
  const [pagina, setPagina] = useState(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [salasData, reservasData, cronoData] = await Promise.all([
        salaService.listar(),
        reservaService.listarTodas(),
        reservaService.obterCronograma(date),
      ]);
      setSalas(salasData);
      setReservas(reservasData);
      setCronograma(cronoData);
    } catch (err) {
      console.error('Erro ao carregar dashboard:', err.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const emailAtual = (user?.email || '').trim().toLowerCase();

  const reservasFiltradas = onlyMine
    ? reservas.filter(
        (r) => (r.reservaDetalhes?.responsavel || '').trim().toLowerCase() === emailAtual
      )
    : reservas;

  const totalPaginas = Math.max(1, Math.ceil(reservasFiltradas.length / ITENS_POR_PAGINA));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const reservasVisiveis = expandido
    ? reservasFiltradas.slice((paginaSegura - 1) * ITENS_POR_PAGINA, paginaSegura * ITENS_POR_PAGINA)
    : reservasFiltradas.slice(0, 5);

  const ativasCount = reservasFiltradas.filter(
    (r) => r.agendamento?.statusGeral !== 'CANCELADO'
  ).length;

  const mediaOcupacao = cronograma?.salas?.length
    ? (
        cronograma.salas.reduce((acc, s) => acc + (s.metricas?.taxaOcupacaoPercentual || 0), 0) /
        cronograma.salas.length
      ).toFixed(1)
    : '0.0';

  const handleSelectSlot = ({ sala, bloco, reserva }) => {
    const [horaInicio, horaFim] = bloco.blocoHorario.split(' - ');
    if (reserva) {
      const respEmail = (reserva.responsavel || '').trim().toLowerCase();
      const canManage = isAdmin || (emailAtual && respEmail === emailAtual);
      if (!canManage) return;
      setSelectedReserva({
        id: reserva.id,
        salaId: sala.salaId,
        titulo: reserva.titulo,
        data: date,
        horaInicio,
        horaFim,
      });
    } else {
      setSelectedReserva({ salaId: sala.salaId, data: date, horaInicio, horaFim });
    }
    setModalOpen(true);
  };

  const handleSaveBooking = async (payload) => {
    setActionError('');
    if (payload.id) {
      await reservaService.atualizar(payload.id, payload);
    } else {
      await reservaService.criar({ ...payload, emailResponsavel: user?.email });
    }
    setPagina(1);
    await loadData();
  };

  const handleCancelBooking = async (id) => {
    setActionError('');
    setBusyId(id);
    try {
      await reservaService.cancelar(id);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setActionError(err.message || 'Erro ao cancelar reserva.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteBooking = async (id) => {
    setActionError('');
    setBusyId(id);
    try {
      await reservaService.deletar(id);
      setReservas((prev) => prev.filter((item) => Number(item.id) !== Number(id)));
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setActionError(err.message || 'Erro ao excluir reserva.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppLayout
      pageTitle="Visão Geral"
      onNewBooking={() => {
        setSelectedReserva({ data: date });
        setModalOpen(true);
      }}
    >
      <div className={styles.pageHeader}>
        <div>
          <h1>Visão Geral</h1>
          <p>Acompanhe a ocupação das salas e gerencie seus agendamentos.</p>
        </div>

        <div className={styles.filterGroup}>
          <button
            type="button"
            className={`${styles.filterBtn} ${!onlyMine ? styles.filterBtnActive : ''}`}
            onClick={() => {
              setOnlyMine(false);
              setPagina(1);
            }}
          >
            Todas as Reservas
          </button>
          <button
            type="button"
            className={`${styles.filterBtn} ${onlyMine ? styles.filterBtnActive : ''}`}
            onClick={() => {
              setOnlyMine(true);
              setPagina(1);
            }}
          >
            Minhas Reservas
          </button>
        </div>
      </div>

      <section className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statTop}><span>Salas Ativas</span><DoorOpen size={16} /></div>
          <div className={styles.statValue}>{salas.length}</div>
          <div className={styles.statSub}>Espaços cadastrados</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statTop}><span>Reservas Ativas</span><CalendarCheck size={16} /></div>
          <div className={styles.statValue}>{ativasCount}</div>
          <div className={styles.statSub}>{onlyMine ? 'No seu perfil' : 'No sistema'}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statTop}><span>Ocupação do Dia</span><BarChart3 size={16} /></div>
          <div className={styles.statValue}>{mediaOcupacao}%</div>
          <div className={styles.statSub}>Média em {date}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statTop}><span>Total Registrado</span><Clock size={16} /></div>
          <div className={styles.statValue}>{reservasFiltradas.length}</div>
          <div className={styles.statSub}>Histórico geral</div>
        </div>
      </section>

      <div className={styles.mainGrid}>
        <TimelineCalendar
          date={date}
          onDateChange={setDate}
          cronograma={cronograma}
          loading={loading}
          currentUserEmail={user?.email}
          onlyMine={onlyMine}
          onSelectSlot={handleSelectSlot}
        />

        <aside className={styles.listCard}>
          <div className={styles.listHeader}>
            <h3>{onlyMine ? 'Meus Agendamentos' : 'Agendamentos Recentes'}</h3>
            <span className={styles.countPill}>{reservasFiltradas.length}</span>
          </div>

          {actionError && (
            <div className={styles.inlineError} role="alert">
              {actionError}
            </div>
          )}

          {reservasFiltradas.length === 0 ? (
            <p className={styles.emptyText}>Nenhum agendamento encontrado.</p>
          ) : (
            <>
              <div className={`${styles.bookingList} ${expandido ? styles.bookingListScroll : ''}`}>
                {reservasVisiveis.map((r) => {
                  const respEmail = (r.reservaDetalhes?.responsavel || '').trim().toLowerCase();
                  const canEdit = isAdmin || (emailAtual && respEmail === emailAtual);
                  const isCancelled = r.agendamento?.statusGeral === 'CANCELADO';
                  const isBusy = Number(busyId) === Number(r.id);

                  return (
                    <div
                      key={r.id}
                      className={`${styles.bookingItem} ${isCancelled ? styles.bookingItemCancelled : ''}`}
                    >
                      <div className={styles.bookingTop}>
                        <strong className={styles.bookingTitle}>{r.reservaDetalhes?.titulo}</strong>
                        <span
                          className={`${styles.badge} ${
                            isCancelled ? styles.badgeCancelado : styles.badgeConfirmado
                          }`}
                        >
                          {r.agendamento?.statusGeral}
                        </span>
                      </div>

                      <div className={styles.bookingMeta}>
                        <span>{r.sala}</span>
                        <span>{r.agendamento?.data} · {r.agendamento?.horario}</span>
                      </div>

                      {canEdit && (
                        <div className={styles.itemActions}>
                          {!isCancelled && (
                            <button
                              type="button"
                              disabled={isBusy}
                              className={styles.actionBtn}
                              onClick={() => handleCancelBooking(r.id)}
                            >
                              {isBusy ? 'Cancelando...' : 'Cancelar'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                            onClick={() => handleDeleteBooking(r.id)}
                          >
                            {isBusy
                              ? 'Excluindo...'
                              : isCancelled
                              ? 'Excluir aviso'
                              : 'Excluir'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {reservasFiltradas.length > 5 && (
                <div className={styles.paginationBar}>
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => {
                      setExpandido((prev) => !prev);
                      setPagina(1);
                    }}
                  >
                    {expandido ? 'Mostrar menos' : `Ver mais (${reservasFiltradas.length})`}
                  </button>

                  {expandido && totalPaginas > 1 && (
                    <div className={styles.pageControls}>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        disabled={paginaSegura === 1}
                        onClick={() => setPagina((p) => Math.max(1, p - 1))}
                      >
                        Anterior
                      </button>
                      <span>{paginaSegura}/{totalPaginas}</span>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        disabled={paginaSegura === totalPaginas}
                        onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                      >
                        Próxima
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      <ReservaModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        salas={salas}
        initialData={selectedReserva}
        onDateChange={setDate}
        onSubmit={handleSaveBooking}
        onCancelBooking={handleCancelBooking}
        onDeleteBooking={handleDeleteBooking}
      />
    </AppLayout>
  );
}