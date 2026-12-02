// src/screens/Register/Register.jsx
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { authService } from '../../services/authService';
import studentB from '../../assets/studentB.png';
import styles from '../Login/AuthForm.module.css';
import { PasswordInput } from '../../components/ui/PasswordInput';

export function Register() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('ALUNO'); // 'ALUNO' | 'PROFESSOR' | 'ADMIN'
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('A senha e a confirmação de senha não coincidem.');
      return;
    }

    setLoading(true);
    try {
      // Mapeia 'ADMIN' -> 'ADMIN' e 'ALUNO'/'PROFESSOR' -> 'USER' no backend (guardando subtipo em tipoPerfil)
      const backendRole = role === 'ADMIN' ? 'ADMIN' : 'USER';
      await authService.signup({
        nome,
        email,
        password,
        role: backendRole,
        tipoPerfil: role,
      });
      navigate('/login');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout studentImage={studentB} studentAlt="Estudante criando conta acadêmica">
      <div className={styles.header}>
        <h2>Criar sua conta</h2>
        <p>Cadastre-se para reservar salas e laboratórios.</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit} autoComplete="off">
        {error && <div className={styles.alertError}>{error}</div>}

        <div className={styles.field}>
          <div className={styles.labelRow}><label>Nome completo</label></div>
          <input
            name="register_nome"
            autoComplete="off"
            required
            className={styles.input}
            placeholder="Fabrício Nascimento"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <div className={styles.labelRow}><label>E-mail institucional</label></div>
          <input
            name="register_email"
            type="email"
            autoComplete="off"
            required
            className={styles.input}
            placeholder="voce@universidade.edu.br"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <div className={styles.labelRow}><label>Perfil acadêmico</label></div>
          <select
            className={styles.input}
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="ALUNO">Aluno</option>
            <option value="PROFESSOR">Professor</option>
            <option value="ADMIN">Admin (Gestão de Salas e Cronograma)</option>
          </select>
        </div>

     <p>Senha</p>
<PasswordInput
  name="register_password"
  autoComplete="new-password"
  minLength={6}
  required
  className={styles.input}
  placeholder="Mínimo de 6 caracteres"
  value={password}
  onChange={(e) => setPassword(e.target.value)}
/>

<p>Confirmar senha</p>
<PasswordInput
  name="register_confirm_password"
  autoComplete="new-password"
  minLength={6}
  required
  className={styles.input}
  placeholder="Repita sua senha"
  value={confirmPassword}
  onChange={(e) => setConfirmPassword(e.target.value)}
/>

        <button type="submit" className={styles.submitBtn} disabled={loading}>
          {loading ? 'Criando conta...' : 'Criar Conta'}
        </button>
      </form>

      <p className={styles.footerText}>
        Já possui uma conta? <Link to="/login">Fazer login</Link>
      </p>
    </AuthLayout>
  );
}