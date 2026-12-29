import { useId } from "react";
import styles from "./order-folio.module.css";

type Emblem = "paid" | "pending" | "invoice" | "decline" | "consent" | "ended" | "refund";

// All motifs share the same engraving area inside the 39-unit bezel.
function Engraving({ kind }: { kind: Emblem }) {
  switch (kind) {
    case "paid":
    case "refund":
      return <>
        {[1, -1].map(side => <g key={side} transform={`translate(70 70) scale(${side} 1)`}>
          <path d="M-5 30Q31 24 26-11" />
          <path fill="currentColor" stroke="none" d="M26-8Q19-15 24-24Q31-17 26-8M26 4Q18 0 18-9Q25-5 26 4M27 3Q26-6 33-10Q34-2 27 3M22 15Q16 9 17 3Q24 7 22 15M23 15Q26 6 33 5Q32 12 23 15M14 23Q8 18 10 11Q17 16 14 23M15 24Q21 16 28 18Q24 24 15 24M4 27Q-1 22 1 16Q8 21 4 27"/>
        </g>)}
        {kind === "paid" ? <path fill="currentColor" stroke="none" d="M52 70Q56 62 65 72Q76 56 91 49Q78 61 66 82Q57 68 52 70Z"/> :
          <path d="M64 57 54 66l10 9M55 66q32-5 27 10-2 6-12 6" strokeWidth="3" />}
      </>;
    case "pending":
      return <>
        {[1,-1].map(side => <g key={side} transform={`translate(70 70) scale(1 ${side})`}>
          <path d="M-19-24H19M-15-27H15M-16-21C-15-6-5-8-2 0M16-21C15-6 5-8 2 0" strokeWidth="2.4"/>
          <path d="M-20-20V-5l-2 5 2 5M20-20V-5l2 5-2 5"/>
          <path fill="currentColor" stroke="none" d="M-23-21l3-3 3 3-3 3zm40 0 3-3 3 3-3 3z"/>
        </g>)}
        <path fill="currentColor" stroke="none" d="M58 55Q70 58 82 55Q80 60 70 67Q60 60 58 55M57 91Q70 74 83 91Z"/>
        <path d="M70 70v9" strokeDasharray="1 3" strokeWidth="2"/>
      </>;
    case "invoice":
      return <>
        <path d="M51 89V51q0-5 5-5h29q6 0 6 8h-9m-1 14V51q0-5 5-5M51 94q-6 0-6-8h23q0 8 6 8H51Zm23 0q6 0 6-6" strokeWidth="2.3"/>
        <path d="M57 57h18M57 62h14M57 67h10M57 79q7-11 6-4t7 0M77 80l-3 11 5-2 2 4 3-11"/>
        <circle cx="82" cy="76" r="9" strokeWidth="2"/>
        <path fill="currentColor" d="m82 71 3 5-3 5-3-5z"/>
      </>;
    case "decline":
      return <>
        <path fill="currentColor" stroke="none" d="M53 90C55 61 70 45 93 44L88 57 79 60 87 60Q83 68 77 71L68 72 75 74Q68 80 60 82L86 50Q68 65 53 90Z"/>
        <path d="M86 50Q57 79 51 97M46 91q16-8 27-4t17-2q3-5-3-5-6 0-9 7t-16 8" strokeWidth="2"/>
        <path d="M58 68Q66 48 86 46"/>
      </>;
    case "consent":
      return <>
        <path d="M56 65V56a14 14 0 0 1 28 0v9M61 63v-7a9 9 0 1 1 18 0v7" strokeWidth="2.6"/>
        <path d="M70 61q9 5 21 5-1 25-21 32-20-7-21-32 12 0 21-5Z" strokeWidth="2.4"/>
        <path d="M54 70q1 14 11 21m21-21Q85 84 75 91M60 79c0-15 20-15 20 0M63 83c3-4-1-11 7-11 7 0 5 8 8 11M66 87c5-8-1-11 4-11s0 5 5 11M70 90l1-7"/>
      </>;
    case "ended":
      return <path d="M48 53Q60 54 70 70T92 87M48 87Q60 86 70 70T92 53M53 48 87 92M53 92 87 48" strokeWidth="2.7"/>;
  }
}

function Seal({ kind }: { kind: Emblem }) {
  const gold = useId();
  const foil = `url(#${gold})`;
  return <svg aria-hidden="true" className={styles.seal} viewBox="0 0 140 140">
    <defs>
      <linearGradient id={gold} x2=".46" y2="1">
        <stop stopColor="#b17c36"/><stop offset=".32" stopColor="#fff0bc"/>
        <stop offset=".69" stopColor="#edc783"/><stop offset="1" stopColor="#ab712d"/>
      </linearGradient>
    </defs>
    <circle cx="70" cy="70" r="67" fill={foil}/>
    <circle cx="70" cy="70" r="63" fill="#102e48" stroke="#945c25"/>
    <g stroke={foil} fill="none">
      <circle cx="70" cy="70" r="59"/><circle cx="70" cy="70" r="39"/>
      {Array.from({ length: 36 }, (_, i) =>
        <ellipse key={i} transform={`rotate(${i * 5} 70 70)`} cx="70" cy="70" rx="57" ry="47" opacity=".6" strokeWidth=".65"/>)}
    </g>
    <g color="#ffdfa0" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <Engraving kind={kind}/>
    </g>
  </svg>;
}

export function PromptSeal({ kind }: { kind: "decline" | "consent" }) {
  return <div className={styles.sealBanner} aria-hidden="true"><Seal kind={kind}/></div>;
}

export function PaymentArt({ kind }: { kind: Exclude<Emblem, "decline" | "consent"> }) {
  return <div className={styles.paymentArt} aria-hidden="true">
    <div className={styles.paper}>
      <span>MEMORA</span>
      <Seal kind={kind}/>
    </div>
  </div>;
}
