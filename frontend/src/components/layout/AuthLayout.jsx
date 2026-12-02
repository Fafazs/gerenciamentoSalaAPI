// src/components/layout/AuthLayout.jsx
import { Building2, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../theme/ThemeContext';
import styles from './AuthLayout.module.css';

export function AuthLayout({ children, studentImage = null, studentAlt = 'Estudante' }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className={styles.wrapper}>
      <aside className={styles.leftPanel}>
        <div className={styles.brand}>
          <Building2 size={22} />
          <span>CampusSpace</span>
        </div>

        <div className={styles.hero}>
          <h1>Gestão inteligente de salas e laboratórios universitários.</h1>
          <p>
            Agende espaços acadêmicos, acompanhe a taxa de ocupação em tempo real e sincronize
            automaticamente com o Google Calendar.
          </p>
        </div>

        {studentImage && (
  <img
    key={studentImage}
    src={studentImage}
    alt={studentAlt}
    className={styles.studentScene}
    aria-hidden="true"
  />
)}

        <footer className={styles.footer}>© 2026 CampusSpace · Sistema Acadêmico</footer>
      </aside>

      <main className={styles.rightPanel}>
        <button
          type="button"
          onClick={toggleTheme}
          className={styles.themeBtn}
          aria-label="Alternar tema"
        >
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        <div className={styles.formContainer}>{children}</div>
      </main>
    </div>
  );
}