import { useId } from "react";
import { encode } from "uqr";

// Join only adjacent dark modules. Leave four modules clear on every side.
export function HandoverSymbol({ code }: { code: string }) {
  const id = useId();
  const ink = `url(#${id})`;
  const { data } = encode(code, { border: 0, ecc: "H" });
  const size = data.length;
  const far = size - 7;
  const strokes: string[] = [];
  data.forEach((row, y) => row.forEach((dark, x) => {
    if (!dark || (x < 7 && (y < 7 || y >= far)) || (x >= far && y < 7)) return;
    const start = `M${x + .5} ${y + .5}`;
    // A zero-length round stroke gives isolated modules the same radius.
    strokes.push(start + (row[x + 1] ? "h1" : "h0"));
    if (data[y + 1]?.[x]) strokes.push(start + "v1");
  }));
  return <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label="One-time delivery QR">
    <defs>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x2="4" y2={size}>
        <stop stopColor="#235776" /><stop offset="1" stopColor="#0a213d" />
      </linearGradient>
    </defs>
    <path stroke={ink} strokeWidth=".91" strokeLinecap="round" fill="none" d={strokes.join("")} />
    {[[0, 0], [far, 0], [0, far]].map(([x, y]) => (
      <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
        {/* Keep the outer radius below half a module so readers can locate the corners. */}
        <path fill={ink} fillRule="evenodd" d="M.3 0H6.7Q7 0 7 .3V6.7Q7 7 6.7 7H.3Q0 7 0 6.7V.3Q0 0 .3 0ZM1 1H6V6H1Z" />
        <rect x="2" y="2" width="3" height="3" rx=".72" fill={ink} />
      </g>
    ))}
  </svg>;
}
