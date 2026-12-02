// src/components/ui/PasswordInput.jsx
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function PasswordInput({
  className = '',
  style = {},
  buttonLabelShow = 'Mostrar senha',
  buttonLabelHide = 'Ocultar senha',
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={className}
        style={{
          width: '100%',
          paddingRight: '2.5rem',
          ...style,
        }}
      />

      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? buttonLabelHide : buttonLabelShow}
        title={visible ? buttonLabelHide : buttonLabelShow}
        style={{
          position: 'absolute',
          right: '0.55rem',
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'transparent',
          border: 'none',
          padding: '0.25rem',
          borderRadius: 'var(--radius-sm)',
          color: 'var(--text-secondary)',
        }}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}