import { CircleHelp, Download, Moon, RotateCw, Sun, SunMoon } from 'lucide-react';
import type { ThemePreference } from '../state/settings';

interface TopBarProps {
  theme: ThemePreference;
  busy: boolean;
  showInstall: boolean;
  onInstallClick: () => void;
  onHelpClick: () => void;
  onThemeClick: () => void;
  onReset: () => void;
}

export function TopBar({
  theme,
  busy,
  showInstall,
  onInstallClick,
  onHelpClick,
  onThemeClick,
  onReset,
}: TopBarProps) {
  const themeName = theme === 'auto' ? 'Automático' : theme === 'light' ? 'Claro' : 'Oscuro';
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : SunMoon;

  return (
    <header className="topbar">
      <div>
        <h1 className="topbar__title">GOES-19</h1>
        <p className="topbar__subtitle">Canal 13 · Infrarrojo</p>
      </div>
      <div className="topbar__actions">
        {showInstall ? (
          <button
            type="button"
            className="icon-btn"
            aria-label="Instalar la app en tu teléfono"
            onClick={onInstallClick}
          >
            <Download size={20} strokeWidth={2.1} aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          className="icon-btn"
          aria-label="Ayuda: qué estás viendo"
          onClick={onHelpClick}
        >
          <CircleHelp size={20} strokeWidth={2.1} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Tema: ${themeName}`}
          onClick={onThemeClick}
        >
          <ThemeIcon size={20} strokeWidth={2.1} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Reiniciar a la hora más actual"
          onClick={onReset}
        >
          <RotateCw
            size={20}
            strokeWidth={2.2}
            className={busy ? 'icon-spin' : undefined}
            aria-hidden="true"
          />
        </button>
      </div>
    </header>
  );
}
