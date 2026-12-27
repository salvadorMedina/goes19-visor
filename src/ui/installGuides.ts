import type { InstallBrowser, InstallPlatform } from '../platform/install';

export type InstallMockKind =
  | 'chrome-android'
  | 'samsung-android'
  | 'firefox-android'
  | 'edge-android'
  | 'safari-ios'
  | 'chrome-ios'
  | 'generic';

export interface InstallGuide {
  key: string;
  label: string;
  platform: InstallPlatform;
  browser: InstallBrowser;
  mock: InstallMockKind;
  caption: string;
  steps: string[];
  note?: string;
}

const ANDROID_GUIDES: InstallGuide[] = [
  {
    key: 'android-chrome',
    label: 'Chrome',
    platform: 'android',
    browser: 'chrome',
    mock: 'chrome-android',
    caption: 'Menú ⋮ arriba a la derecha',
    steps: [
      'Abre esta página en Chrome.',
      'Toca el menú ⋮ (tres puntos) arriba a la derecha.',
      'Toca "Instalar app". Si no aparece, elige "Agregar a pantalla principal".',
      'Confirma "Instalar".',
    ],
  },
  {
    key: 'android-samsung',
    label: 'Samsung Internet',
    platform: 'android',
    browser: 'samsung',
    mock: 'samsung-android',
    caption: 'Menú ≡ abajo a la derecha',
    steps: [
      'Abre esta página en Samsung Internet.',
      'Toca el menú ≡ (tres líneas) abajo a la derecha.',
      'Toca "Agregar página a" y luego "Pantalla de inicio".',
      'Confirma "Agregar".',
    ],
  },
  {
    key: 'android-firefox',
    label: 'Firefox',
    platform: 'android',
    browser: 'firefox',
    mock: 'firefox-android',
    caption: 'Menú ⋮ abajo a la derecha',
    steps: [
      'Abre esta página en Firefox.',
      'Toca el menú ⋮ (tres puntos) abajo a la derecha.',
      'Toca "Instalar". Si no aparece, elige "Agregar a pantalla de inicio".',
      'Confirma "Agregar".',
    ],
  },
  {
    key: 'android-edge',
    label: 'Edge',
    platform: 'android',
    browser: 'edge',
    mock: 'edge-android',
    caption: 'Menú ≡ abajo a la derecha',
    steps: [
      'Abre esta página en Edge.',
      'Toca el menú ≡ (tres líneas) abajo a la derecha.',
      'Toca "Instalar app" o "Agregar a teléfono".',
      'Confirma "Instalar" o "Agregar".',
    ],
  },
  {
    key: 'android-other',
    label: 'Otro',
    platform: 'android',
    browser: 'other',
    mock: 'generic',
    caption: 'Menú del navegador',
    steps: [
      'Abre el menú de tu navegador (⋮ o ≡).',
      'Busca "Instalar app" o "Agregar a pantalla de inicio".',
      'Confirma la instalación o "Agregar".',
    ],
  },
];

const IOS_GUIDES: InstallGuide[] = [
  {
    key: 'ios-safari',
    label: 'Safari',
    platform: 'ios',
    browser: 'safari',
    mock: 'safari-ios',
    caption: 'Botón Compartir en la barra inferior',
    steps: [
      'Abre esta página en Safari.',
      'Toca el botón Compartir (el cuadrado con la flecha hacia arriba) en la barra inferior.',
      'Desliza y toca "Agregar a pantalla de inicio".',
      'Toca "Agregar".',
    ],
    note: 'En iPhone, Safari es la forma recomendada de instalar la app.',
  },
  {
    key: 'ios-chrome',
    label: 'Chrome',
    platform: 'ios',
    browser: 'chrome',
    mock: 'chrome-ios',
    caption: 'Botón Compartir en la barra inferior',
    steps: [
      'Abre esta página en Chrome.',
      'Toca el botón Compartir.',
      'Toca "Agregar a pantalla de inicio".',
      'Confirma "Agregar".',
    ],
    note: 'Si no ves la opción, abre la página en Safari e inténtalo desde ahí.',
  },
  {
    key: 'ios-other',
    label: 'Otro',
    platform: 'ios',
    browser: 'other',
    mock: 'generic',
    caption: 'Menú o botón Compartir',
    steps: [
      'Abre el menú o el botón Compartir de tu navegador.',
      'Busca "Agregar a pantalla de inicio".',
      'Confirma "Agregar".',
    ],
    note: 'En iPhone, si no aparece, abre la página en Safari.',
  },
];

const OTHER_GUIDES: InstallGuide[] = [
  {
    key: 'other-generic',
    label: 'Navegador',
    platform: 'other',
    browser: 'other',
    mock: 'generic',
    caption: 'Menú del navegador',
    steps: [
      'Abre el menú de tu navegador.',
      'Busca "Instalar app" o "Agregar a pantalla de inicio".',
      'Confirma la instalación o "Agregar".',
    ],
  },
];

export function getInstallGuides(platform: InstallPlatform): InstallGuide[] {
  if (platform === 'android') return ANDROID_GUIDES;
  if (platform === 'ios') return IOS_GUIDES;
  return OTHER_GUIDES;
}

/** Guía del navegador pedido; si no existe en la plataforma, cae a "Otro". */
export function getInstallGuide(platform: InstallPlatform, browser: InstallBrowser): InstallGuide {
  const guides = getInstallGuides(platform);
  return (
    guides.find((guide) => guide.browser === browser) ??
    guides.find((guide) => guide.browser === 'other') ??
    guides[0]
  );
}
