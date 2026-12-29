import { hasFingerprint } from "@/lib/orders/mainflow";
import type { ReactNode } from "react";
import type { AccountRingHistory } from "@/lib/account-orders";
import { Info, label, orderTime, personalizationLabels } from "./account-order-records";
import { OrderDisclosure } from "./order-detail-layout";
import styles from "./order-folio.module.css";

type Version = AccountRingHistory["versions"][number];

function RingReplacementCertificates({ certificates }: {
  certificates: NonNullable<AccountRingHistory["replacementCertificates"]>;
}) {
  return (
    <section className="mt-5 border-t border-customer-border/35 pt-4" aria-labelledby="ring-replacement-certificates">
      <h3 id="ring-replacement-certificates" className="font-semibold">Gemstone replacement certificates</h3>
      {certificates.state === "unavailable" ? (
        <p className="mt-2 text-sm text-customer-muted">Certificate references are temporarily unavailable.</p>
      ) : certificates.state !== "ready" || certificates.value.length === 0 ? (
        <p className="mt-2 text-sm text-customer-muted">No replacement certificates have been published for this ring.</p>
      ) : (
        <ul className="mt-2 divide-y divide-customer-border/35">
          {certificates.value.map(({ previous, replacement }) => (
            <li key={JSON.stringify([previous, replacement])} className="py-3">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Info caption="Previous gemstone">
                  <span className="block">{previous.provider}</span>
                  <span className="block">Certificate {previous.certificateNo}</span>
                </Info>
                <Info caption="Replacement gemstone">
                  <span className="block">{replacement.provider}</span>
                  <span className="block">Certificate {replacement.certificateNo}</span>
                </Info>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RingFact({ caption, children, icon }: {
  caption: string; children: ReactNode; icon?: "metal" | "size" | Version["personalizationPackage"];
}) {
  if (!icon) return <Info caption={caption}>{children}</Info>;
  return <div className="min-w-0">
    <dt>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round">
        {icon === "metal" ? <path d="m2 16 2-8 14-3 4 8-14 4Zm2-8 6 1 8-4M8 17l2-8"/> :
          icon === "size" ? <path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 5q-6 7 0 14m8-14q6 7 0 14M7 12h10m-8-2-2 2 2 2m6-4 2 2-2 2"/> :
          icon === "SOUNDWAVE" ? <path d="M2 10v4m4-8v12m4-16v20m4-15v10m4-13v16m4-10v4"/> :
          icon === "FINGERPRINT" ? <path d="M3 13C2 0 22-2 21 13M5 18C9 14 3 6 12 6s4 10 8 11M8 21c6-8-1-11 4-11s0 6 5 10m-5 2 1-6"/> :
          <path d="m4 4 11 3 4 8-4 4-8-4Zm0 0 7 7m2 9 7-7 2 2-7 7Z"/>}
      </svg>
      {caption}
    </dt>
    <dd className="wrap-anywhere">{children}</dd>
  </div>;
}

export function RingConfiguration({ version, className = styles.specs, illustrated, memoryEnabled = version.draft?.memoryEnabled }: {
  version: Version; className?: string; illustrated?: boolean; memoryEnabled?: boolean;
}) {
  return <dl className={className}>
    <RingFact icon={illustrated ? "metal" : undefined} caption="Material">{version.materialName}</RingFact>
    <RingFact icon={illustrated ? "size" : undefined} caption="Ring size">{version.targetSize}</RingFact>
    <RingFact icon={illustrated ? version.personalizationPackage : undefined} caption="Personalization">{version.personalizationPackage === "NONE" ? "No personalization" : personalizationLabels[version.personalizationPackage]}</RingFact>
    {memoryEnabled !== undefined && <Info caption="Digital Memory and WebAR">{memoryEnabled ? "Included" : "Not selected"}</Info>}
    {version.gemstones?.map((stone) => <Info key={stone.slotNumber} caption={`Gemstone · Position ${stone.slotNumber}`}>
      {stone.optionName}{stone.certificateNumber && <span className="block text-xs text-customer-muted">Certificate {stone.certificateNumber}</span>}
    </Info>)}
  </dl>;
}

function EarlierConfiguration({ version, current, compact }: { version: Version; current?: Version; compact: boolean }) {
  // Collapse only matching display fields. Keep all stone and certificate details visible.
  if (compact && current && version.targetSize !== current.targetSize &&
    version.templateName === current.templateName && version.materialName === current.materialName &&
    version.personalizationPackage === current.personalizationPackage &&
    version.draft?.memoryEnabled === current.draft?.memoryEnabled && !version.gemstones?.length && !current.gemstones?.length) {
    return <p>Ring size changed from <b>{version.targetSize}</b> to <b>{current.targetSize}</b>.</p>;
  }
  return <RingConfiguration version={version} className={compact ? styles.dialogRingSpecs : undefined} />;
}

export function RingVersionHistory({ result, compact = false }: { result: AccountRingHistory; compact?: boolean }) {
  const current = result.versions.find(({ isCurrent }) => isCurrent);
  const earlier = result.versions.filter(({ id }) => id !== current?.id).toSorted((left, right) => right.versionNo - left.versionNo);
  return <>
    {current && compact && <div aria-current="true">
      <div className={styles.historyHeading}>
        <b>Version {current.versionNo}</b><strong>Current version</strong>
        <time dateTime={current.createdAt}>{orderTime.format(new Date(current.createdAt))}</time>
      </div>
      {hasFingerprint(current.personalizationPackage) && current.status && current.status !== "REVIEW_NOT_REQUIRED" && <p>{label(current.status)}</p>}
      {current.customerConfirmedAt ? <p>Confirmed {orderTime.format(new Date(current.customerConfirmedAt))}</p> :
        current.submittedAt && <p>Submitted {orderTime.format(new Date(current.submittedAt))}</p>}
      <RingConfiguration version={current} className={styles.dialogRingSpecs} />
    </div>}
    {current && !compact && <div className={styles.currentVersion} aria-current="true">
      <div>
        <p className={styles.currentVersionLabel}>Current version</p>
        <p className={styles.currentVersionNumber}>Version {current.versionNo}</p>
      </div>
      <div className={styles.currentVersionFacts}>
        {hasFingerprint(current.personalizationPackage) && current.status && current.status !== "REVIEW_NOT_REQUIRED" && <p>{label(current.status)}</p>}
        <p>{current.materialName} · Size {current.targetSize}</p>
        {current.customerConfirmedAt ? <p>Confirmed <time dateTime={current.customerConfirmedAt}>{orderTime.format(new Date(current.customerConfirmedAt))}</time></p> :
          current.submittedAt ? <p>Submitted <time dateTime={current.submittedAt}>{orderTime.format(new Date(current.submittedAt))}</time></p> :
            <p>Created <time dateTime={current.createdAt}>{orderTime.format(new Date(current.createdAt))}</time></p>}
      </div>
    </div>}
    {earlier.length > 0 && <ol className={compact ? undefined : styles.versionList} aria-label="Earlier versions">{earlier.map((version) => <li key={version.id}>
      <OrderDisclosure borderless flush={compact} title={`Version ${version.versionNo}${hasFingerprint(version.personalizationPackage) && version.status ? ` · ${label(version.status)}` : ""}`}>
        {(!compact || version.templateName !== current?.templateName) && <p className="mb-1 font-semibold">{version.templateName}</p>}
        <p className="mb-3 text-sm text-customer-muted">Created <time dateTime={version.createdAt}>{orderTime.format(new Date(version.createdAt))}</time> (Vietnam time)</p>
        <EarlierConfiguration version={version} current={current} compact={compact} />
        {version.submittedAt && <p className="mt-3 text-sm">Submitted {orderTime.format(new Date(version.submittedAt))}</p>}
        {version.customerConfirmedAt && <p className="mt-1 text-sm">Confirmed {orderTime.format(new Date(version.customerConfirmedAt))}</p>}
      </OrderDisclosure>
    </li>)}</ol>}
    {result.replacementCertificates && <RingReplacementCertificates certificates={result.replacementCertificates} />}
  </>;
}
