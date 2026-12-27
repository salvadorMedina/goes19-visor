import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface GuideStep {
  title: string;
  text: string;
  target: string;
  fallback?: string;
}

export const GUIDE_STEPS: readonly GuideStep[] = [
  {
    target: '.viewer',
    title: 'Mira el satélite GOES-19',
    text: 'Estas son las imágenes más recientes del satélite, actualizadas cada 10 minutos. El visor muestra el Canal 13 infrarrojo: las nubes más frías y altas se ven con colores y pueden indicar lluvias. La hora es de Perú.',
  },
  {
    target: '.product-picker',
    fallback: '.stage__visual',
    title: 'Elige la región',
    text: 'Cambia entre Perú, Perú Norte, Centro, Sur, Sudamérica o Planeta (disco completo).',
  },
  {
    target: '.stage__side .panel',
    title: 'Elige el período y muévete en el tiempo',
    text: 'Alterna entre 3 horas (frames cada 10 minutos) y 24 horas (frames cada 20 minutos). Arrastra la línea de tiempo o usa play/pausa, ±1 frame y velocidad.',
  },
  {
    target: '.viewer__tools',
    fallback: '.viewer',
    title: 'Zoom y pantalla despejada',
    text: 'Haz zoom con pinza, doble toque, rueda o los botones + y −. El botón del ojo oculta hora, contador y zoom para ver solo la imagen.',
  },
  {
    target: '.actions',
    fallback: '.stage__side',
    title: 'Exporta o viaja en el tiempo',
    text: 'Exporta la secuencia como GIF (cuadro completo o la vista con zoom) o busca otra fecha y hora.',
  },
  {
    target: '.topbar__actions',
    fallback: '.topbar',
    title: 'Tema, reiniciar y ayuda',
    text: 'Cambia entre tema claro, oscuro o automático; Reiniciar vuelve a la hora más actual; el botón ? abre la ayuda y esta guía; y en el teléfono verás el botón para instalar la app.',
  },
];

interface GuideLayout {
  top: number;
  left: number;
  width: number;
  height: number;
  placement: 'top' | 'bottom';
}

function findTarget(step: GuideStep): Element | null {
  return document.querySelector(step.target) ?? (step.fallback ? document.querySelector(step.fallback) : null);
}

export function GuideOverlay({ onClose }: { onClose: () => void }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [layout, setLayout] = useState<GuideLayout | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const step = GUIDE_STEPS[stepIndex];
  const total = GUIDE_STEPS.length;
  const isLast = stepIndex === total - 1;

  const updateLayout = useCallback(() => {
    const el = findTarget(step);
    if (!el) {
      setLayout(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    const pad = 8;
    const center = rect.top + rect.height / 2;
    setLayout({
      top: Math.max(4, rect.top - pad),
      left: Math.max(4, rect.left - pad),
      width: Math.min(window.innerWidth - 8, rect.width + pad * 2),
      height: rect.height + pad * 2,
      placement: center > window.innerHeight * 0.55 ? 'top' : 'bottom',
    });
  }, [step]);

  useEffect(() => {
    const el = findTarget(step);
    if (el && typeof el.scrollIntoView === 'function') {
      try {
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
      } catch {
        // jsdom u otros entornos sin layout
      }
    }
    updateLayout();
    const canAnimate = typeof window.requestAnimationFrame === 'function';
    const raf = canAnimate ? window.requestAnimationFrame(updateLayout) : 0;
    const raf2 = canAnimate
      ? window.requestAnimationFrame(() => window.requestAnimationFrame(updateLayout))
      : 0;
    cardRef.current?.focus({ preventScroll: true });
    window.addEventListener('resize', updateLayout);
    window.addEventListener('scroll', updateLayout, true);
    return () => {
      if (typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(raf);
        window.cancelAnimationFrame(raf2);
      }
      window.removeEventListener('resize', updateLayout);
      window.removeEventListener('scroll', updateLayout, true);
    };
  }, [step, stepIndex, updateLayout]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const placement = layout?.placement ?? 'bottom';

  return (
    <div className="guide-root" role="dialog" aria-modal="true" aria-label="Guía rápida">
      <div className={`guide-blocker${layout ? '' : ' guide-blocker--dim'}`} />
      {layout ? (
        <div
          className="guide-spotlight"
          aria-hidden="true"
          style={{
            top: layout.top,
            left: layout.left,
            width: layout.width,
            height: layout.height,
          }}
        />
      ) : null}
      <div
        ref={cardRef}
        className={`guide-card${placement === 'top' ? ' guide-card--top' : ''}`}
        tabIndex={-1}
        data-testid="guide-card"
      >
        <div className="guide-card__meta">
          <span className="guide-card__step">
            Paso {stepIndex + 1} de {total}
          </span>
          <span className="guide-card__dots" aria-hidden="true">
            {GUIDE_STEPS.map((_, i) => (
              <span key={i} className={`guide-dot${i === stepIndex ? ' guide-dot--active' : ''}`} />
            ))}
          </span>
        </div>
        <h2 className="guide-card__title">{step.title}</h2>
        <p className="guide-card__text">{step.text}</p>
        <div className="guide-card__actions">
          <button type="button" className="guide-btn guide-btn--ghost" onClick={onClose}>
            Saltar
          </button>
          <div className="guide-card__nav">
            {stepIndex > 0 ? (
              <button
                type="button"
                className="guide-btn guide-btn--secondary"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Anterior
              </button>
            ) : null}
            {isLast ? (
              <button type="button" className="guide-btn guide-btn--primary" onClick={onClose}>
                Listo
              </button>
            ) : (
              <button
                type="button"
                className="guide-btn guide-btn--primary"
                onClick={() => setStepIndex((i) => Math.min(total - 1, i + 1))}
              >
                Siguiente
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
