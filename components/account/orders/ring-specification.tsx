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

export function RingConfiguration({ version, className = styles.specs, memoryEnabled = version.draft?.memoryEnabled }: {
  version: Version; className?: string; memoryEnabled?: boolean;
}) {
  return <dl className={className}>
    <Info caption="Material">{version.materialName}</Info>
    <Info caption="Ring size">{version.targetSize}</Info>
    <Info caption="Personalization">{version.personalizationPackage === "NONE" ? "No personalization" : personalizationLabels[version.personalizationPackage]}</Info>
    {memoryEnabled !== undefined && <Info caption="Digital Memory and WebAR">{memoryEnabled ? "Included" : "Not selected"}</Info>}
    {version.gemstones?.map((stone) => <Info key={stone.slotNumber} caption={`Gemstone · Position ${stone.slotNumber}`}>
      {stone.optionName}{stone.certificateNumber && <span className="block text-xs text-customer-muted">Certificate {stone.certificateNumber}</span>}
    </Info>)}
  </dl>;
}

export function RingVersionHistory({ result, compact = false }: { result: AccountRingHistory; compact?: boolean }) {
  const current = result.versions.find(({ isCurrent }) => isCurrent);
  const earlier = result.versions.filter(({ id }) => id !== current?.id).toSorted((left, right) => right.versionNo - left.versionNo);
  return <>
    {current && <div className={styles.currentVersion} aria-current="true">
      <div>
        <p className={styles.currentVersionLabel}>Current version</p>
        <p className={styles.currentVersionNumber}>Version {current.versionNo}</p>
      </div>
      <div className={styles.currentVersionFacts}>
        {current.status && current.status !== "REVIEW_NOT_REQUIRED" && <p>{label(current.status)}</p>}
        <p>{current.materialName} · Size {current.targetSize}</p>
        {current.customerConfirmedAt ? <p>Confirmed <time dateTime={current.customerConfirmedAt}>{orderTime.format(new Date(current.customerConfirmedAt))}</time></p> :
          current.submittedAt ? <p>Submitted <time dateTime={current.submittedAt}>{orderTime.format(new Date(current.submittedAt))}</time></p> :
            <p>Created <time dateTime={current.createdAt}>{orderTime.format(new Date(current.createdAt))}</time></p>}
      </div>
    </div>}
    {earlier.length > 0 && <ol className={compact ? undefined : styles.versionList} aria-label="Earlier versions">{earlier.map((version) => <li key={version.id}>
      <OrderDisclosure borderless flush={compact} title={`Version ${version.versionNo}${version.status ? ` · ${label(version.status)}` : ""}`}>
        <p className="mb-1 font-semibold">{version.templateName}</p>
        <p className="mb-3 text-sm text-customer-muted">Created <time dateTime={version.createdAt}>{orderTime.format(new Date(version.createdAt))}</time> (Vietnam time)</p>
        <RingConfiguration version={version} className={compact ? styles.dialogRingSpecs : undefined} />
        {version.submittedAt && <p className="mt-3 text-sm">Submitted {orderTime.format(new Date(version.submittedAt))}</p>}
        {version.customerConfirmedAt && <p className="mt-1 text-sm">Confirmed {orderTime.format(new Date(version.customerConfirmedAt))}</p>}
      </OrderDisclosure>
    </li>)}</ol>}
    {result.replacementCertificates && <RingReplacementCertificates certificates={result.replacementCertificates} />}
  </>;
}
