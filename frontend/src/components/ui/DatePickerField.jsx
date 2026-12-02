// src/components/ui/DatePickerField.jsx
import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './DatePickerField.module.css';

const DIAS_SEMANA_LABEL = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function isWeekend(dateStr) {
  if (!dateStr) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 || dow === 6;
}

function formatarDataBR(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function DatePickerField({
  value,
  onChange,
  periodoData = {},
  title = 'Clique para escolher a data',
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mesReferencia, setMesReferencia] = useState(
    () => (value ? value.slice(0, 7) : new Date().toISOString().slice(0, 7))
  );
  const pickerRef = useRef(null);

  useEffect(() => {
    if (value) setMesReferencia(value.slice(0, 7));
  }, [value]);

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

  const mudarMes = (delta) => {
    const [y, m] = mesReferencia.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMesReferencia(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`);
  };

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
        title={title}
      >
        <span>{formatarDataBR(value)}</span>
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
              const isSelected = diaStr === value;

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
                    onChange(diaStr);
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
                onChange(hojeStr);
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
}