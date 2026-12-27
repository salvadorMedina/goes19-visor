export const GUIDE_STORAGE_KEY = 'goes19-guide-v1';

export function hasSeenGuide(): boolean {
  try {
    return localStorage.getItem(GUIDE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markGuideSeen(): void {
  try {
    localStorage.setItem(GUIDE_STORAGE_KEY, '1');
  } catch {
    // almacenamiento no disponible
  }
}
