import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Sheet } from './Sheet';

export interface ActionOption {
  key: string;
  label: string;
  sublabel?: string;
  icon?: ReactNode;
  checked?: boolean;
  onSelect: () => void;
}

interface ActionSheetProps {
  open: boolean;
  title: string;
  message?: string;
  options: ActionOption[];
  onClose: () => void;
}

export function ActionSheet({ open, title, message, options, onClose }: ActionSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <h2 className="sheet__title">{title}</h2>
      {message ? <p className="sheet__text">{message}</p> : null}
      <div className="action-group">
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            className="action-item"
            onClick={() => {
              onClose();
              option.onSelect();
            }}
          >
            <span className="action-item__label">
              {option.icon}
              <span className="action-item__text">
                <span>{option.label}</span>
                {option.sublabel ? (
                  <span className="action-item__sublabel">{option.sublabel}</span>
                ) : null}
              </span>
            </span>
            {option.checked ? (
              <Check size={18} strokeWidth={2.6} className="action-item__check" aria-hidden="true" />
            ) : null}
          </button>
        ))}
      </div>
      <div className="sheet__buttons">
        <button type="button" className="sheet__cancel" onClick={onClose}>
          Cancelar
        </button>
      </div>
    </Sheet>
  );
}
