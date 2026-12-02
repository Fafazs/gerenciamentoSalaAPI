// src/screens/ForgotPassword/ForgotPassword.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { authService } from '../../services/authService';
import styles from '../Login/AuthForm.module.css';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState({ type: '', msg: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: '', msg: '' });
    try {
      await authService.forgotPassword(email);
      setStatus({ type: 'success', msg: 'Instruções de recuperação enviadas para o seu e-mail.' });
    } catch (err) {
      setStatus({ type: 'error', msg: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className={styles.header}>
        <h2>Recuperar senha</h2>
        <p>Informe seu e-mail para receber o link de redefinição.</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        {status.msg && (
          <div className={status.type === 'success' ? styles.alertSuccess : styles.alertError}>
            {status.msg}
          </div>
        )}

        <div className={styles.field}>
          <div className={styles.labelRow}><label>E-mail cadastrado</label></div>
          <input
            type="email"
            required
            className={styles.input}
            placeholder="voce@universidade.edu.br"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <button type="submit" className={styles.submitBtn} disabled={loading}>
          {loading ? 'Enviando...' : 'Enviar link de recuperação'}
        </button>
      </form>

      <p className={styles.footerText}>
        Lembrou a senha? <Link to="/login">Voltar para o login</Link>
      </p>
    </AuthLayout>
  );
}