// src/screens/ResetPassword/ResetPassword.jsx
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { httpClient } from '../../api/httpClient';
import styles from '../Login/AuthForm.module.css';
import { PasswordInput } from '../../components/ui/PasswordInput';

function extrairTokenRecuperacao() {
  const hash = window.location.hash ? window.location.hash.slice(1) : '';
  const hashParams = new URLSearchParams(hash);
  const queryParams = new URLSearchParams(window.location.search);

  return (
    hashParams.get('access_token') ||
    queryParams.get('access_token') ||
    queryParams.get('token') ||
    ''
  );
}

export function ResetPassword() {
  const [accessToken, setAccessToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState({ type: '', msg: '' });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = extrairTokenRecuperacao();
    setAccessToken(token);
    if (!token) {
      setStatus({
        type: 'error',
        msg: 'Token de recuperação não encontrado na URL. Abra o link mais recente enviado ao seu e-mail.',
      });
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', msg: '' });

    if (!accessToken) {
      setStatus({ type: 'error', msg: 'Link inválido ou expirado. Solicite uma nova recuperação.' });
      return;
    }

    if (password.length < 6) {
      setStatus({ type: 'error', msg: 'A nova senha deve ter pelo menos 6 caracteres.' });
      return;
    }

    if (password !== confirmPassword) {
      setStatus({ type: 'error', msg: 'As senhas não coincidem.' });
      return;
    }

    setLoading(true);
    try {
      const res = await httpClient('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ password, accessToken }),
      });
      setStatus({
        type: 'success',
        msg: res.message || 'Senha redefinida com sucesso! Redirecionando para o login...',
      });
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setStatus({ type: 'error', msg: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className={styles.header}>
        <h2>Redefinir senha</h2>
        <p>Digite sua nova senha para concluir a recuperação da conta.</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        {status.msg && (
          <div className={status.type === 'success' ? styles.alertSuccess : styles.alertError}>
            {status.msg}
          </div>
        )}

        <PasswordInput
  minLength={6}
  required
  className={styles.input}
  placeholder="Mínimo de 6 caracteres"
  value={password}
  onChange={(e) => setPassword(e.target.value)}
/>

<PasswordInput
  minLength={6}
  required
  className={styles.input}
  placeholder="Repita a nova senha"
  value={confirmPassword}
  onChange={(e) => setConfirmPassword(e.target.value)}
/>

        <button type="submit" className={styles.submitBtn} disabled={loading || !accessToken}>
          {loading ? 'Salvando nova senha...' : 'Salvar nova senha'}
        </button>
      </form>

      <p className={styles.footerText}>
        Voltar para o <Link to="/login">Login</Link>
      </p>
    </AuthLayout>
  );
}