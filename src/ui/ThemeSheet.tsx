import type { ReactNode } from 'react';
import { Moon, Sun, SunMoon } from 'lucide-react';
import type { ThemePreference } from '../state/settings';
import { ActionSheet } from './ActionSheet';

const OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string; icon: ReactNode }> = [
  { value: 'auto', label: 'Automático', icon: <SunMoon size={19} aria-hidden="true" /> },
  { value: 'light', label: 'Claro', icon: <Sun size={19} aria-hidden="true" /> },
  { value: 'dark', label: 'Oscuro', icon: <Moon size={19} aria-hidden="true" /> },
];

interface ThemeSheetProps {
  open: boolean;
  value: ThemePreference;
  onChange: (theme: ThemePreference) => void;
  onClose: () => void;
}

export function ThemeSheet({ open, value, onChange, onClose }: ThemeSheetProps) {
  return (
    <ActionSheet
      open={open}
      title="Tema"
      message="Elegí cómo se ve la app."
      onClose={onClose}
      options={OPTIONS.map((option) => ({
        key: option.value,
        label: option.label,
        icon: option.icon,
        checked: value === option.value,
        onSelect: () => onChange(option.value),
      }))}
    />
  );
}
