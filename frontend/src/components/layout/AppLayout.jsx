// src/components/layout/AppLayout.jsx
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu, Moon, Sun, Plus, LayoutDashboard, DoorOpen, User, LogOut,
  ChevronRight, Calendar, CalendarCheck2, CalendarOff, CheckCircle2,
  Building2, AlertTriangle, ShieldAlert,
} from 'lucide-react';
import { useTheme } from '../../theme/ThemeContext';
import { useAuth } from '../../services/AuthContext';
import { httpClient } from '../../api/httpClient';
import { Modal } from '../ui/Modal';
import { FeedbackObrigatorioModal } from '../modals/FeedbackObrigatorioModal';
import styles from './AppLayout.module.css';

export function AppLayout({ pageTitle, onNewBooking, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleStatusBanner, setGoogleStatusBanner] = useState('');

  const { theme, toggleTheme } = useTheme();
  const { user, isAdmin, logout, refreshUser, updateLocalUser } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.nome || user?.email || 'US').slice(0, 2).toUpperCase();
  const googleAtivo = Boolean(user?.googleCalendarAtivo);

  // Detecta retorno do OAuth do Google (?google=connected ou ?google=error)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleParam = params.get('google');
    if (!googleParam) return;

    let cancelled = false;

    async function sincronizarRetornoGoogle() {
      if (googleParam === 'connected') {
        updateLocalUser({ googleCalendarAtivo: true });
        if (refreshUser) {
          await refreshUser();
        }
        if (!cancelled) {
          setGoogleStatusBanner('Google Calendar conectado com sucesso!');
        }
      } else {
        const reason = params.get('reason') || 'erro_desconhecido';
        if (!cancelled) {
          setGoogleStatusBanner(`Não foi possível conectar o Google Calendar (${reason}).`);
        }
      }

      if (!cancelled) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }

    sincronizarRetornoGoogle();

    return () => {
      cancelled = true;
    };
  }, [refreshUser, updateLocalUser]);

  const handleLogout = () => {
    setProfileModalOpen(false);
    logout();
    navigate('/login');
  };

  const handleAtivarGoogleCalendar = async () => {
    setGoogleLoading(true);
    try {
      const data = await httpClient('/google/auth-url');
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      setGoogleStatusBanner(err.message);
      setGoogleLoading(false);
    }
  };

  const handleDesconectarGoogle = async () => {
    setGoogleLoading(true);
    try {
      await httpClient('/google/desconectar', { method: 'DELETE' });
      updateLocalUser({ googleCalendarAtivo: false });
      await refreshUser();
      setGoogleStatusBanner('Google Calendar desconectado.');
    } catch (err) {
      setGoogleStatusBanner(err.message);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.leftGroup}>
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: '0.95rem',
              cursor: 'pointer',
            }}
          >
            <Building2 size={20} />
            <span>CampusSpace</span>
          </button>

          <div className={styles.breadcrumb}>
            <ChevronRight size={14} />
            <strong>{pageTitle}</strong>
          </div>
        </div>

        <div className={styles.rightGroup}>
          <Link
            to="/profile"
            title={
              googleAtivo
                ? 'Google Calendar ativo — clique para gerenciar'
                : 'Google Calendar inativo — clique para conectar'
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.32rem 0.65rem',
              borderRadius: '999px',
              fontSize: '0.75rem',
              fontWeight: 600,
              border: '1px solid var(--border-color)',
              background: googleAtivo ? 'var(--success-bg)' : 'var(--bg-subtle)',
              color: googleAtivo ? 'var(--success-text)' : 'var(--text-secondary)',
            }}
          >
            {googleAtivo ? <CalendarCheck2 size={15} /> : <CalendarOff size={15} />}
            <span>{googleAtivo ? 'Calendar ativo' : 'Calendar off'}</span>
          </Link>

          {user?.strikesAtivos > 0 && (
            <span
              title="Strikes ativos por não comparecimento/atraso"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.78rem',
                fontWeight: 600,
                padding: '0.25rem 0.6rem',
                borderRadius: '999px',
                background: 'var(--danger-bg)',
                color: 'var(--danger-text)',
              }}
            >
              <ShieldAlert size={14} />
              {user.strikesAtivos} strike{user.strikesAtivos > 1 ? 's' : ''}
            </span>
          )}

          {onNewBooking && (
            <button className={styles.primaryCta} onClick={onNewBooking}>
              <Plus size={16} />
              <span className={styles.ctaText}>Nova Reserva</span>
            </button>
          )}
          <button className={styles.iconBtn} onClick={toggleTheme} aria-label="Tema">
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button
            className={styles.avatar}
            onClick={() => setProfileModalOpen(true)}
            title="Opções da conta"
          >
            {initials}
          </button>
        </div>
      </header>

      {googleStatusBanner && (
        <div
          style={{
            background: 'var(--bg-subtle)',
            borderBottom: '1px solid var(--border-color)',
            padding: '0.6rem 1.5rem',
            fontSize: '0.85rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{googleStatusBanner}</span>
          <button
            onClick={() => setGoogleStatusBanner('')}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
          >
            Fechar
          </button>
        </div>
      )}

      <div className={styles.body}>
        {sidebarOpen && <div className={styles.backdrop} onClick={() => setSidebarOpen(false)} />}

        <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}>
          <nav className={styles.navList}>
            <NavLink
              to="/"
              end
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
              }
            >
              <LayoutDashboard size={18} />
              <span>Visão Geral</span>
            </NavLink>

            {isAdmin && (
              <NavLink
                to="/admin/salas"
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
                }
              >
                <DoorOpen size={18} />
                <span>Gerenciar Salas</span>
              </NavLink>
            )}

            <NavLink
              to="/profile"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
              }
            >
              <User size={18} />
              <span>Meu Perfil</span>
            </NavLink>
          </nav>

          <button className={styles.logoutBtn} onClick={handleLogout}>
            <LogOut size={18} />
            <span>Sair</span>
          </button>
        </aside>

        <main className={styles.content}>{children}</main>
      </div>

      {/* Modal do botão de perfil no Header */}
      <Modal
        open={profileModalOpen}
        title="Opções da Conta"
        onClose={() => setProfileModalOpen(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div
            style={{
              padding: '0.75rem',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-subtle)',
              fontSize: '0.85rem',
            }}
          >
            <strong style={{ display: 'block', fontSize: '0.95rem' }}>{user?.nome}</strong>
            <span style={{ color: 'var(--text-secondary)' }}>{user?.email}</span>
            <div style={{ marginTop: '0.4rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                Perfil: {isAdmin ? 'Administrador' : 'Estudante / Professor'}
              </span>
              {googleAtivo ? (
                <span style={{ fontSize: '0.75rem', color: 'var(--success-text)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <CheckCircle2 size={13} /> Google Calendar Ativo
                </span>
              ) : (
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <AlertTriangle size={13} /> Google Calendar Inativo
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className={styles.navItem}
            style={{ border: '1px solid var(--border-color)', background: 'transparent', cursor: 'pointer', width: '100%' }}
            onClick={() => {
              setProfileModalOpen(false);
              navigate('/profile');
            }}
          >
            <User size={18} />
            <span>Ver Perfil</span>
          </button>

          {!googleAtivo ? (
            <button
              type="button"
              className={styles.navItem}
              disabled={googleLoading}
              style={{ border: '1px solid var(--border-color)', background: 'transparent', cursor: 'pointer', width: '100%' }}
              onClick={handleAtivarGoogleCalendar}
            >
              <Calendar size={18} />
              <span>{googleLoading ? 'Redirecionando ao Google...' : 'Ativar Google Calendar'}</span>
            </button>
          ) : (
            <button
              type="button"
              className={styles.navItem}
              disabled={googleLoading}
              style={{ border: '1px solid var(--border-color)', background: 'transparent', cursor: 'pointer', width: '100%' }}
              onClick={handleDesconectarGoogle}
            >
              <Calendar size={18} />
              <span>{googleLoading ? 'Desconectando...' : 'Desconectar Google Calendar'}</span>
            </button>
          )}

          <button
            type="button"
            className={styles.logoutBtn}
            style={{ border: '1px solid var(--danger-bg)' }}
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Sair</span>
          </button>
        </div>
      </Modal>

      {/* Popup obrigatório de feedback pós-uso */}
      <FeedbackObrigatorioModal />
    </div>
  );
}