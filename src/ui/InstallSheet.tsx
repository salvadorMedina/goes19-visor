import { useEffect, useState } from 'react';
import { Sheet } from './Sheet';
import { InstallMock } from './InstallMock';
import { getInstallGuide, getInstallGuides } from './installGuides';
import type { InstallBrowser, InstallPlatform } from '../platform/install';
import type { InstallPromptOutcome } from '../platform/useInstallApp';

interface InstallSheetProps {
  open: boolean;
  platform: InstallPlatform;
  initialBrowser: InstallBrowser;
  canPrompt: boolean;
  onPromptInstall: () => Promise<InstallPromptOutcome>;
  onClose: () => void;
}

export function InstallSheet({
  open,
  platform,
  initialBrowser,
  canPrompt,
  onPromptInstall,
  onClose,
}: InstallSheetProps) {
  const guides = getInstallGuides(platform);
  const [browser, setBrowser] = useState<InstallBrowser>(initialBrowser);
  const [outcome, setOutcome] = useState<InstallPromptOutcome | null>(null);

  useEffect(() => {
    if (!open) return;
    setBrowser(initialBrowser);
    setOutcome(null);
  }, [open, initialBrowser, platform]);

  const guide = getInstallGuide(platform, browser);

  async function handlePromptInstall() {
    const result = await onPromptInstall();
    setOutcome(result);
  }

  return (
    <Sheet open={open} onClose={onClose} label="Instalar en tu teléfono">
      <h2 className="sheet__title">Instalar en tu teléfono</h2>
      <p className="sheet__text">
        GOES-19 es una app web: se instala desde el navegador, sin APK, y se abre a pantalla
        completa desde tu pantalla de inicio.
      </p>

      <div className="install-content">
        {canPrompt ? (
          <div className="install-prompt">
            <button type="button" className="btn btn--primary" onClick={handlePromptInstall}>
              Instalar ahora
            </button>
            {outcome === 'accepted' ? (
              <p className="install-outcome" role="status">
                Listo. Busca el ícono de GOES-19 en tu pantalla de inicio.
              </p>
            ) : outcome === 'dismissed' ? (
              <p className="install-outcome" role="status">
                Instalación cancelada. Puedes usar los pasos de abajo.
              </p>
            ) : (
              <p className="install-hint">Se abrirá el diálogo de instalación de tu navegador.</p>
            )}
          </div>
        ) : null}

        <div className="install-tabs" role="tablist" aria-label="Elige tu navegador">
          {guides.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              className="install-tab"
              aria-selected={item.browser === guide.browser}
              onClick={() => setBrowser(item.browser)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="install-guide" role="tabpanel" aria-label={`Pasos para ${guide.label}`}>
          <InstallMock kind={guide.mock} caption={guide.caption} />
          <ol className="install-steps">
            {guide.steps.map((step, index) => (
              <li key={index} className="install-step">
                <span className="install-step__num" aria-hidden="true">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          {guide.note ? <p className="install-note">{guide.note}</p> : null}
        </div>
      </div>

      <div className="sheet__buttons">
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Entendido
        </button>
      </div>
    </Sheet>
  );
}
