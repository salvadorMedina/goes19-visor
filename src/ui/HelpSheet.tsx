import { Sheet } from './Sheet';

interface HelpSheetProps {
  open: boolean;
  onRepeatGuide: () => void;
  onClose: () => void;
}

const HELP_IMAGE = `${import.meta.env.BASE_URL}help/canal13-ejemplo.webp`;

export function HelpSheet({ open, onRepeatGuide, onClose }: HelpSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} label="¿Qué estás viendo?">
      <h2 className="sheet__title">¿Qué estás viendo?</h2>
      <div className="help-content">
        <figure className="help-figure">
          <img
            src={HELP_IMAGE}
            alt="Ejemplo de imagen GOES-19 Canal 13 anotada: cimas muy frías que pueden indicar lluvia, escala de temperatura en grados Celsius y zonas grises de superficie o nubes bajas."
            loading="lazy"
          />
          <figcaption>Ejemplo: GOES-19 · Canal 13 (10.33 µm) · SENAMHI</figcaption>
        </figure>
        <p>
          Son imágenes del satélite <strong>GOES-19</strong> (NOAA/NASA) procesadas por SENAMHI.
          Estás viendo el <strong>Canal 13 infrarrojo</strong> (10.33 µm), que mide la temperatura
          de brillo de las nubes y de la superficie, de día y de noche.
        </p>
        <p>
          Cuanto más fría y alta es la cima de una nube (valores negativos de la escala), más
          probable es que sea una tormenta que pueda producir lluvias. Los grises son superficie o
          nubes bajas.
        </p>
        <p>
          La animación muestra cómo se mueven y desarrollan las nubes; la hora es de Perú (UTC-5).
          No es un radar de lluvia: para avisos oficiales, consultá SENAMHI.
        </p>
      </div>
      <div className="sheet__buttons">
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Entendido
        </button>
        <button type="button" className="sheet__cancel" onClick={onRepeatGuide}>
          Repetir guía
        </button>
      </div>
    </Sheet>
  );
}
