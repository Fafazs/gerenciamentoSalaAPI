// src/screens/Profile/Profile.jsx
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, Trash2, AlertTriangle } from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../services/AuthContext';
import { authService } from '../../services/authService';
import { httpClient } from '../../api/httpClient';
import styles from './Profile.module.css';

function formatarCargo(role) {
  const r = (role || 'USER').toUpperCase();
  if (r === 'ADMIN') return 'Administrador';
  if (r === 'PROFESSOR') return 'Professor';
  return 'Estudante / Usuário';
}

export function Profile() {
  const { user, updateLocalUser, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [nome, setNome] = useState(user?.nome || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [googleMsg, setGoogleMsg] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      await authService.updateProfile({ nome });
      updateLocalUser({ nome });
      setProfileMsg('Perfil atualizado com sucesso.');
    } catch (err) {
      setProfileMsg(err.message);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPassMsg('');
    if (newPassword !== confirmPassword) {
      setPassMsg('As senhas não coincidem.');
      return;
    }
    try {
      await authService.updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPassMsg('Senha atualizada com sucesso.');
    } catch (err) {
      setPassMsg(err.message);
    }
  };

  const handleToggleGoogle = async () => {
    setGoogleMsg('');
    setGoogleLoading(true);
    try {
      if (user?.googleCalendarAtivo) {
        await httpClient('/google/desconectar', { method: 'DELETE' });
        updateLocalUser({ googleCalendarAtivo: false });
        if (refreshUser) await refreshUser();
        setGoogleMsg('Google Calendar desconectado.');
      } else {
        const data = await httpClient('/google/auth-url');
        if (data?.url) window.location.href = data.url;
      }
    } catch (err) {
      setGoogleMsg(err.message);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleConfirmDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError('');
    setDeletingAccount(true);
    try {
      await authService.deleteAccount();
      setDeleteModalOpen(false);
      logout();
      navigate('/login');
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <AppLayout pageTitle="Perfil">
      <Link to="/" className={styles.backLink}>
        <ArrowLeft size={15} /> Voltar
      </Link>

      <div className={styles.header}>
        <h1>Meu Perfil</h1>
        <p>Gerencie suas informações pessoais, segurança e integrações.</p>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>Conta</h2>
          <form className={styles.form} onSubmit={handleSaveProfile}>
            <div className={styles.field}>
              <label>Nome completo</label>
              <input required value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>

            <div className={styles.field}>
              <label>E-mail (não alterável)</label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                readOnly
                style={{ opacity: 0.7, cursor: 'not-allowed' }}
              />
            </div>

            <div className={styles.field}>
              <label>Cargo / Perfil (não alterável)</label>
              <input
                type="text"
                value={formatarCargo(user?.role)}
                disabled
                readOnly
                style={{ opacity: 0.7, cursor: 'not-allowed' }}
              />
            </div>

            {profileMsg && <p className={styles.feedback}>{profileMsg}</p>}
            <button type="submit" className={styles.primaryBtn}>Salvar perfil</button>
          </form>
        </section>

        <section className={styles.card}>
          <h2>Alterar senha</h2>
          <form className={styles.form} onSubmit={handleUpdatePassword}>
            <div className={styles.field}>
              <label>Nova senha</label>
              <input
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label>Confirmar nova senha</label>
              <input
                type="password"
                minLength={6}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            {passMsg && <p className={styles.feedback}>{passMsg}</p>}
            <button type="submit" className={styles.secondaryBtn}>Atualizar senha</button>
          </form>
        </section>

        <section className={styles.card}>
          <h2>Integração Google Calendar</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            {user?.googleCalendarAtivo
              ? 'Sua conta está conectada. Suas reservas são sincronizadas automaticamente na sua agenda.'
              : 'Conecte sua conta Google para enviar automaticamente suas reservas para o Google Calendar.'}
          </p>
          {googleMsg && (
            <p className={styles.feedback} style={{ marginBottom: '0.75rem' }}>
              {googleMsg}
            </p>
          )}
          <button
            type="button"
            onClick={handleToggleGoogle}
            disabled={googleLoading}
            className={user?.googleCalendarAtivo ? styles.secondaryBtn : styles.primaryBtn}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
          >
            <Calendar size={16} />
            {googleLoading
              ? 'Processando...'
              : user?.googleCalendarAtivo
              ? 'Desconectar Google Calendar'
              : 'Ativar Google Calendar'}
          </button>
        </section>

        <section className={styles.card} style={{ borderColor: 'var(--danger-bg)' }}>
          <h2 style={{ color: 'var(--danger-text)' }}>Zona de Perigo</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            Ao excluir sua conta, todos os seus dados, reservas e integrações serão removidos permanentemente.
          </p>
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteError('');
              setDeleteModalOpen(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.62rem 1.1rem',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              background: 'var(--danger-bg)',
              color: 'var(--danger-text)',
              fontWeight: 600,
              fontSize: '0.86rem',
              cursor: 'pointer',
            }}
          >
            <Trash2 size={16} />
            Deletar minha conta
          </button>
        </section>
      </div>

      <Modal
        open={deleteModalOpen}
        title="Confirmar exclusão da conta"
        onClose={() => !deletingAccount && setDeleteModalOpen(false)}
      >
        <form className={styles.form} onSubmit={handleConfirmDeleteAccount}>
          <div
            style={{
              display: 'flex',
              gap: '0.65rem',
              padding: '0.8rem',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--danger-bg)',
              color: 'var(--danger-text)',
              fontSize: '0.84rem',
            }}
          >
            <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Atenção: esta ação é irreversível.</strong>
              <p style={{ marginTop: '0.25rem' }}>
                Sua conta ({user?.email}) e suas reservas vinculadas serão excluídas definitivamente.
              </p>
            </div>
          </div>

          <div className={styles.field}>
            <label>
              Digite <strong>DELETAR</strong> para confirmar:
            </label>
            <input
              required
              placeholder="DELETAR"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
            />
          </div>

          {deleteError && <p className={styles.feedback} style={{ color: 'var(--danger-text)' }}>{deleteError}</p>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={deletingAccount}
              onClick={() => setDeleteModalOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETAR'}
              style={{
                padding: '0.62rem 1.1rem',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                background: 'var(--danger-text)',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: deleteConfirmText.trim().toUpperCase() === 'DELETAR' ? 'pointer' : 'not-allowed',
                opacity: deleteConfirmText.trim().toUpperCase() === 'DELETAR' ? 1 : 0.5,
              }}
            >
              {deletingAccount ? 'Excluindo conta...' : 'Excluir definitivamente'}
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}