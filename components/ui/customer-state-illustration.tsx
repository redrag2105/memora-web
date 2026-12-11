export type CustomerStateArtwork = "ring" | "memory";

export function CustomerStateIllustration({ artwork }: { artwork: CustomerStateArtwork }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 144 120" fill="none"
      className="h-auto w-[112px] text-customer-muted sm:w-[152px]" stroke="currentColor"
      strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="72" cy="102" rx="42" ry="5" className="fill-customer-border/15 stroke-none" />
      {artwork === "ring" && <>
        <ellipse cx="72" cy="66" rx="30" ry="29" />
        <ellipse cx="72" cy="67" rx="24" ry="23" />
        <path d="M53 42l9-13h20l9 13-19 19-19-19zM53 42h38M62 29l10 32 10-32" className="fill-customer-surface" />
      </>}
      {artwork === "memory" && <>
        <path d="M39 59l25-25 41 41-25 25z" className="fill-customer-surface" />
        <rect x="50" y="30" width="45" height="59" rx="5" className="fill-customer-surface" />
        <rect x="57" y="38" width="31" height="33" rx="1" />
        <path d="M57 62l9-9 7 7 5-5 10 10M63 80h19" />
        <circle cx="78" cy="47" r="2.5" />
      </>}
      <path d="M36 41v10m-5-5h10m69-18v14m-7-7h14" className="stroke-ring-accent" />
    </svg>
  );
}
