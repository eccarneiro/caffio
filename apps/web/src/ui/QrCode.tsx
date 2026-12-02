import { type ReactNode, useMemo } from 'react';
import { encode } from 'uqr';

/** QR code em SVG, gerado no navegador: o segredo do 2FA não passa por nenhum serviço externo. */
export function QrCode({ value, label }: { value: string; label: string }): ReactNode {
  const { path, size } = useMemo(() => {
    const qr = encode(value, { border: 2 });
    let d = '';
    qr.data.forEach((row, y) => {
      row.forEach((dark, x) => {
        if (dark) d += `M${String(x)} ${String(y)}h1v1h-1z`;
      });
    });
    return { path: d, size: qr.size };
  }, [value]);

  return (
    <svg
      className="qr"
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#07080A" />
    </svg>
  );
}
