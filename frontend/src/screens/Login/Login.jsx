// src/screens/Login/Login.jsx
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { useAuth } from '../../services/AuthContext';
import studentA from '../../assets/studentA.png';
import styles from './AuthForm.module.css';
import { PasswordInput } from '../../components/ui/PasswordInput';
const SAVED_EMAIL_KEY = 'remembered_login_email';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberEmail, setRememberEmail] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const saved = localStorage.getItem(SAVED_EMAIL_KEY);
    if (saved) {
      setEmail(saved);
      setRememberEmail(true);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      if (rememberEmail) {
        localStorage.setItem(SAVED_EMAIL_KEY, email.trim());
      } else {
        localStorage.removeItem(SAVED_EMAIL_KEY);
      }
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout studentImage={studentA} studentAlt="Estudante no sistema de reservas">
      <div className={styles.header}>
        <h2>Bem-vindo de volta</h2>
        <p>Informe suas credenciais acadêmicas para acessar o painel.</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        {error && <div className={styles.alertError}>{error}</div>}

        <div className={styles.field}>
          <div className={styles.labelRow}><label>E-mail institucional</label></div>
          <input
            type="email"
            required
            className={styles.input}
            placeholder="voce@universidade.edu.br"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <div className={styles.labelRow}>
            <label>Senha</label>
            <Link to="/forgot-password" className={styles.linkMuted}>Esqueceu a senha?</Link>
          </div>
          <PasswordInput
  minLength={6}
  required
  className={styles.input}
  placeholder="Mínimo de 6 caracteres"
  value={password}
  onChange={(e) => setPassword(e.target.value)}
/>
        </div>

        <label className={styles.checkboxRow}>
          <input
            type="checkbox"
            checked={rememberEmail}
            onChange={(e) => {
              const checked = e.target.checked;
              setRememberEmail(checked);
              if (!checked) localStorage.removeItem(SAVED_EMAIL_KEY);
            }}
          />
          <span>Lembrar último e-mail de login</span>
        </label>

        <button type="submit" className={styles.submitBtn} disabled={loading}>
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>

      <p className={styles.footerText}>
        Ainda não possui conta? <Link to="/register">Criar conta</Link>
      </p>
    </AuthLayout>
  );
}