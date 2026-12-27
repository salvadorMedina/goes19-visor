import type { ReactNode } from 'react';
import type { InstallMockKind } from './installGuides';

function Dots({ x, y }: { x: number; y: number }) {
  return (
    <g className="install-mock__icon">
      <circle cx={x} cy={y - 7} r="2.6" />
      <circle cx={x} cy={y} r="2.6" />
      <circle cx={x} cy={y + 7} r="2.6" />
    </g>
  );
}

function Lines({ x, y }: { x: number; y: number }) {
  return (
    <g className="install-mock__icon">
      <rect x={x - 8} y={y - 7} width="16" height="2.6" rx="1.3" />
      <rect x={x - 8} y={y - 1.3} width="16" height="2.6" rx="1.3" />
      <rect x={x - 8} y={y + 4.4} width="16" height="2.6" rx="1.3" />
    </g>
  );
}

function ShareGlyph({ x, y }: { x: number; y: number }) {
  return (
    <g className="install-mock__stroke">
      <path d={`M${x - 6} ${y - 2} v9 a2.5 2.5 0 0 0 2.5 2.5 h7 a2.5 2.5 0 0 0 2.5 -2.5 v-9`} />
      <path d={`M${x} ${y + 2} V${y - 10}`} />
      <path d={`M${x - 4.5} ${y - 5.5} L${x} ${y - 10} L${x + 4.5} ${y - 5.5}`} />
    </g>
  );
}

function Chevrons({ x, y }: { x: number; y: number }) {
  return (
    <g className="install-mock__stroke">
      <path d={`M${x} ${y - 6} L${x - 5} ${y} L${x} ${y + 6}`} />
      <path d={`M${x + 22} ${y - 6} L${x + 27} ${y} L${x + 22} ${y + 6}`} />
    </g>
  );
}

function Ring({ x, y, r = 18 }: { x: number; y: number; r?: number }) {
  return <circle cx={x} cy={y} r={r} className="install-mock__ring" />;
}

function TopChromeBar({ dots = true }: { dots?: boolean }) {
  return (
    <>
      <rect x="10" y="8" width="280" height="38" rx="12" className="install-mock__bar" />
      <rect x="28" y="18" width="178" height="18" rx="9" className="install-mock__pill" />
      <rect x="40" y="24" width="86" height="6" rx="3" className="install-mock__icon" />
      {dots ? (
        <>
          <Dots x={262} y={27} />
          <Ring x={262} y={27} />
        </>
      ) : null}
    </>
  );
}

function BottomDotsBar() {
  return (
    <>
      <rect x="10" y="44" width="280" height="38" rx="12" className="install-mock__bar" />
      <circle cx="32" cy="63" r="5" className="install-mock__icon" />
      <circle cx="56" cy="63" r="5" className="install-mock__icon" />
      <rect x="78" y="54" width="146" height="18" rx="9" className="install-mock__pill" />
      <Dots x={262} y={63} />
      <Ring x={262} y={63} />
    </>
  );
}

function BottomLinesBar() {
  return (
    <>
      <rect x="10" y="44" width="280" height="38" rx="12" className="install-mock__bar" />
      <circle cx="32" cy="63" r="5" className="install-mock__icon" />
      <circle cx="56" cy="63" r="5" className="install-mock__icon" />
      <rect x="78" y="54" width="146" height="18" rx="9" className="install-mock__pill" />
      <Lines x={262} y={63} />
      <Ring x={262} y={63} />
    </>
  );
}

function IosPillTop() {
  return (
    <>
      <rect x="10" y="6" width="280" height="32" rx="12" className="install-mock__bar" />
      <rect x="92" y="14" width="116" height="16" rx="8" className="install-mock__pill" />
    </>
  );
}

function IosBottomBar({ shareX }: { shareX: number }) {
  return (
    <>
      <rect x="10" y="46" width="280" height="38" rx="12" className="install-mock__bar" />
      <Chevrons x={32} y={65} />
      <rect x="228" y="56" width="14" height="18" rx="3" className="install-mock__stroke" />
      <rect x="258" y="56" width="14" height="14" rx="3" className="install-mock__stroke" />
      <ShareGlyph x={shareX} y={65} />
      <Ring x={shareX} y={65} />
    </>
  );
}

function renderMock(kind: InstallMockKind): ReactNode {
  switch (kind) {
    case 'chrome-android':
      return <TopChromeBar />;
    case 'firefox-android':
      return <BottomDotsBar />;
    case 'samsung-android':
    case 'edge-android':
      return <BottomLinesBar />;
    case 'safari-ios':
      return (
        <>
          <IosPillTop />
          <IosBottomBar shareX={150} />
        </>
      );
    case 'chrome-ios':
      return (
        <>
          <TopChromeBar dots={false} />
          <IosBottomBar shareX={150} />
        </>
      );
    case 'generic':
    default:
      return (
        <>
          <rect x="80" y="26" width="140" height="40" rx="12" className="install-mock__bar" />
          <Lines x={150} y={46} />
          <Ring x={150} y={46} r={20} />
        </>
      );
  }
}

export function InstallMock({ kind, caption }: { kind: InstallMockKind; caption: string }) {
  return (
    <figure className="install-figure">
      <svg
        className="install-mock"
        viewBox="0 0 300 92"
        role="img"
        aria-label={`Ilustración: ${caption}`}
      >
        <rect x="1" y="1" width="298" height="90" rx="16" className="install-mock__frame" />
        {renderMock(kind)}
      </svg>
      <figcaption className="install-mock-caption">{caption}</figcaption>
    </figure>
  );
}
