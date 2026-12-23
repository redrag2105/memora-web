"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { CheckoutFrame } from "@/components/cart/checkout-frame";
import { CheckoutReviewDetails } from "@/components/cart/checkout-review-details";
import { CheckoutComplete } from "@/components/cart/checkout-complete";
import { CheckoutPhoneCode } from "@/components/cart/checkout-phone-verification";
import { Button } from "@/components/ui/button";
import { FolioPaper } from "@/components/ui/folio";
import { PriceAmount } from "@/components/ui/price-amount";
import { PreviewZoomControls, type ZoomAction } from "@/components/ui/preview-tools";
import { verifiedCustomDeposit, type CustomQuote, type CustomRequestInput } from "@/lib/catalog/custom-dossier";
import { dossierFixtureAccept, dossierFixtureAssessment, dossierFixtureOrder, dossierFixturePayment,
  dossierFixtureQuote, dossierFixtureRequest } from "@/lib/catalog/custom-dossier-fixture";
import { studioSelection } from "./editorial/studio-controls";

const Canvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const nothing = () => {};
const sections = "grid gap-4 rounded-2xl border border-customer-border/30 bg-customer-surface p-4 sm:p-6";
const pickup = { address: "MEMORA fixture boutique" };
const contact = { name: "Fixture customer", phone: "Test phone", email: "" };
const fixtureCode = "123456";

function QuoteSummary({ quote }: { quote: CustomQuote }) {
  return <FolioPaper>
    <h2 className="font-serif text-2xl">Quotation {quote.binding.quoteVersion}</h2>
    <dl className="mt-4 grid gap-2 text-sm">
      {quote.lines.map(({ kind, amount, description }) => <div key={kind} className="flex justify-between gap-3">
        <dt>{description}</dt><dd><PriceAmount amount={amount} /></dd>
      </div>)}
      <div className="flex justify-between gap-3"><dt>Quotation discount</dt><dd><PriceAmount amount={-quote.discount} /></dd></div>
      <div className="flex items-baseline justify-between gap-3 border-t border-customer-border/30 pt-3"><dt>Net merchandise</dt>
        <dd><PriceAmount amount={quote.netMerchandise} variant="total" /></dd></div>
      <div className="flex justify-between gap-3"><dt>Status</dt><dd className="capitalize">{quote.state.replaceAll("-", " ")}</dd></div>
      <div className="flex justify-between gap-3"><dt>Lead time</dt><dd>{quote.leadTime}</dd></div>
      <div className="flex justify-between gap-3"><dt>Valid through</dt>
        <dd>{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(quote.expiresAt)}</dd></div>
    </dl>
    <p className="mt-3 text-sm text-customer-muted">Fixture policy · 50% of net merchandise is due first. Delivery is included in the balance.</p>
  </FolioPaper>;
}

export function CustomDossierFixture() {
  const [origin, setOrigin] = useState<CustomRequestInput["origin"]["kind"]>("CREATE_FROM_SCRATCH");
  const [conversion, setConversion] = useState(false);
  const [material, setMaterial] = useState("18K yellow gold");
  const [requests, setRequests] = useState<ReturnType<typeof dossierFixtureRequest>[]>([]);
  const [assessment, setAssessment] = useState<ReturnType<typeof dossierFixtureAssessment>>();
  const [quotes, setQuotes] = useState<CustomQuote[]>([]);
  const [archivedQuotes, setArchivedQuotes] = useState<CustomQuote[]>([]);
  const [acceptance, setAcceptance] = useState<ReturnType<typeof dossierFixtureAccept>>();
  const [screen, setScreen] = useState<"dossier" | "details" | "review" | "deposit" | "complete">("dossier");
  const [receiving, setReceiving] = useState<"pickup" | "delivery">("pickup");
  const [verifiedContact, setVerifiedContact] = useState(false);
  const [phoneChallenge, setPhoneChallenge] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [order, setOrder] = useState<ReturnType<typeof dossierFixtureOrder>>();
  const [payment, setPayment] = useState<ReturnType<typeof dossierFixturePayment>>();
  const [command, setCommand] = useState<{ action: ZoomAction }>();
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [clock, setClock] = useState(1_800_000_000_000);
  const request = requests.at(-1);
  const quote = quotes.at(-1);
  const earlierQuotes = [...archivedQuotes, ...quotes.slice(0, -1)];
  const receipt = order && payment && verifiedCustomDeposit(order, payment.attempt, payment.receipt);
  const label = request?.design.title ?? (origin === "FROM_PRESET" ? "The Reimagined Bar" : "The Morning Band");
  const model = origin === "FROM_PRESET" ? "band" : "sculptural";
  const shownMaterial = editing ? material : request?.design.configuration.material ?? material;

  async function sendFixtureCode() {
    setPhoneChallenge(true); setPhoneInput(""); setPhoneError("");
    return undefined;
  }

  function verifyFixtureCode() {
    if (!phoneChallenge) return;
    if (phoneInput !== fixtureCode) { setPhoneError("Use the test verification code shown in this fixture."); return; }
    setVerifiedContact(true); setPhoneChallenge(false); setPhoneError("");
  }

  function submit() {
    if (request && !editing || origin === "FROM_PRESET" && !conversion) return;
    const submitted = dossierFixtureRequest(origin, crypto.randomUUID(), clock + 1, requests.length + 1, request?.binding.requestId, material);
    setClock(submitted.submittedAt);
    if (quotes.length) setArchivedQuotes([...archivedQuotes, ...quotes.map((previous): CustomQuote => ({ ...previous, state: "superseded" }))]);
    setRequests([...requests, submitted]); setAssessment(undefined); setQuotes([]); setAcceptance(undefined);
    setEditing(false); setNotice("");
  }

  function issueQuote() {
    if (!assessment) return;
    const next = dossierFixtureQuote(assessment, quotes.length + 1, Math.max(clock, assessment.decidedAt) + 1, request);
    if (!next) return;
    setClock(next.issuedAt);
    setQuotes([...quotes.map((previous): CustomQuote => ({ ...previous, state: "superseded" })), next]);
    setAcceptance(undefined); setNotice("");
  }

  function updateQuote(state: "declined" | "revision-requested") {
    if (!quote || acceptance) return;
    setQuotes([...quotes.slice(0, -1), { ...quote, state }]);
    if (state === "revision-requested") setEditing(true);
  }

  function place() {
    if (!quote || !acceptance || !request || !verifiedContact || order) return;
    const snapshot = dossierFixtureOrder(quote, acceptance, receiving, request.design.configuration.services, crypto.randomUUID(), clock + 1);
    if (!snapshot) {
      setNotice("The quotation is no longer eligible. Return to the dossier to request an update.");
      return;
    }
    setOrder(snapshot);
    setClock(clock + 1);
    setScreen("deposit");
  }

  function simulatePayment(state: Parameters<typeof dossierFixturePayment>[1]) {
    if (!order || receipt) return;
    const previousAttempt = payment?.attempt;
    const key = previousAttempt && (previousAttempt.state === "pending" || previousAttempt.state === "unknown")
      ? previousAttempt.idempotencyKey : crypto.randomUUID();
    const result = dossierFixturePayment(order, state, key, clock + 1);
    setPayment(result);
    setClock(clock + 1);
    if (verifiedCustomDeposit(order, result.attempt, result.receipt)) setScreen("complete");
  }

  if (screen !== "dossier" && quote && request) {
    const delivery = receiving === "delivery";
    // The displayed schedule is explicitly synthetic. The same fixture order builder supplies review and deposit.
    const schedule = acceptance && dossierFixtureOrder(quote, acceptance, receiving, request.design.configuration.services,
      "19ef640b-c39b-4baf-82cb-48d1479aaa83", clock);
    if (screen === "complete" && receipt && order) return <CheckoutFrame stage="complete" preview>
      <CheckoutComplete reference={order.orderId} products={[{ id: order.ringId, name: label }]} paid={receipt.amount} remaining={order.remainingBalance} />
      <div className="grid justify-items-center gap-3 p-4">
        <p>Receiving · {order.receiving === "pickup" ? "Store pickup" : "Home delivery"}</p>
        {order.outstandingServices.includes("FINGERPRINT") && <p>Fingerprint capture is required in store after verified deposit.</p>}
        {order.outstandingServices.includes("SOUNDWAVE") && <p>Provide your recording through the authorized source workflow after deposit.</p>}
        <Button variant="customer-secondary" onClick={() => setScreen("dossier")}>View simulated design</Button>
      </div>
    </CheckoutFrame>;
    return <CheckoutFrame stage={screen === "deposit" || screen === "complete" ? "review" : screen} origin="custom" preview orderSummary={<QuoteSummary quote={quote} />}
      orderLocked={screen === "deposit"} onBack={screen === "deposit" ? undefined : () => setScreen(screen === "review" ? "details" : "dossier")}>
      {screen === "details" && <section className={sections} aria-label="Fixture contact and receiving">
        <h2 className="font-serif text-2xl">Contact and receiving</h2>
        <p>Use the supplied test contact. No message is sent and no personal data is collected.</p>
        {!verifiedContact && <Button variant="customer-secondary" onClick={sendFixtureCode}>Send test code</Button>}
        {phoneChallenge && <p className="text-sm">Fixture verification code <strong>{fixtureCode}</strong></p>}
        <CheckoutPhoneCode id="dossier-fixture-phone" phone={{
          session: phoneChallenge ? { state: "challenge", challengeId: "9c157ca5-73bd-4435-a4ec-92fd2bbd8220", codeLength: 6,
            expiresAt: clock + 120_000, resendAt: clock } : undefined,
          verified: verifiedContact, code: phoneInput, message: phoneError, expired: false, resendIn: 0, action: undefined,
          setInput: (value) => { setPhoneInput(value.replace(/\D/g, "").slice(0, 6)); setPhoneError(""); },
          confirm: verifyFixtureCode, send: sendFixtureCode,
        }} />
        <fieldset className="flex flex-wrap gap-2"><legend>Receiving method</legend>
          <button className={studioSelection} type="button" aria-pressed={!delivery} onClick={() => setReceiving("pickup")}>Store pickup</button>
          <button className={studioSelection} type="button" aria-pressed={delivery} onClick={() => setReceiving("delivery")}>Home delivery</button>
        </fieldset>
        <Button variant="customer-primary" disabled={!verifiedContact || !schedule} onClick={() => setScreen("review")}>Review &amp; Pay</Button>
      </section>}
      {screen === "review" && <>
        <CheckoutReviewDetails {...contact} phoneVerified={verifiedContact} emailVerified={false} preview previewDelivery={delivery}
          receiving={delivery ? "DELIVERY" : "PICKUP"} deliveryAddress={delivery ? "Fixture delivery area" : undefined}
          store={pickup} schedule={schedule ? { amount: schedule.deposit, remaining: schedule.remainingBalance } : undefined}
          editingDisabled={false} onEdit={() => setScreen("details")} />
        <Button variant="customer-primary" disabled={!schedule} onClick={place}>Place simulated order</Button>
      </>}
      {screen === "deposit" && order && <section className={sections} aria-label="Simulated deposit">
        <h2 className="font-serif text-2xl">Simulated deposit</h2>
        <PriceAmount amount={order.deposit} variant="deposit" />
        <p role="status">Payment status · {payment?.attempt.state ?? "Awaiting simulation"}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="customer-secondary" onClick={() => simulatePayment("pending")}>Simulate pending</Button>
          <Button variant="customer-secondary" onClick={() => simulatePayment("failed")}>Simulate failure</Button>
          <Button variant="customer-secondary" onClick={() => simulatePayment("cancelled")}>Simulate cancellation</Button>
          <Button variant="customer-secondary" onClick={() => simulatePayment("unknown")}>Simulate delayed receipt</Button>
          <Button variant="customer-primary" onClick={() => simulatePayment("confirmed")}>Simulate matching receipt</Button>
        </div>
      </section>}
      {notice && <p role="alert">{notice}</p>}
    </CheckoutFrame>;
  }

  return <main className="min-h-dvh bg-(--luminous-porcelain) text-(--luminous-ocean)">
    <div className="mx-auto grid max-w-7xl gap-5 p-4 sm:p-8">
      <header>
        <p className="text-sm font-semibold">Development fixture · Simulated lifecycle</p>
        <h1 className="font-serif text-4xl sm:text-5xl">Your Design Dossier.</h1>
        <p className="mt-2">Explore the custom quotation journey with synthetic data.</p>
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,26rem)]">
        <section aria-label="Configured design" className="grid content-start gap-3">
          <figure className="overflow-hidden rounded-2xl border border-customer-border/25 bg-stone-100">
            <div className="aspect-[4/3] max-h-[34rem]">
              <Canvas modelUrl={`/qa/geometry/model/${model}`} metalColor={shownMaterial === "18K white gold" ? "#e3dfd7" : "#d9ae5e"} atelierLighting="pavilion"
                autoRotate={false} command={command} preserveView onReady={nothing} onUnavailable={nothing} />
            </div>
            <figcaption className="flex flex-wrap items-center justify-between gap-4 border-t border-customer-border/25 p-4">
              <span className="font-serif text-2xl">{label}</span><PreviewZoomControls onAction={(action) => setCommand({ action })} />
            </figcaption>
          </figure>
          {!request && <fieldset className={sections}>
            <legend className="font-semibold">Design origin</legend>
            <div className="flex flex-wrap gap-2">
              <button className={studioSelection} type="button" aria-pressed={origin === "CREATE_FROM_SCRATCH"}
                onClick={() => setOrigin("CREATE_FROM_SCRATCH")}>Original Design</button>
              <button className={studioSelection} type="button" aria-pressed={origin === "FROM_PRESET"}
                onClick={() => setOrigin("FROM_PRESET")}>Customize from preset</button>
            </div>
            {origin === "FROM_PRESET" && <label className="flex items-start gap-2">
              <input className="mt-1" type="checkbox" checked={conversion} onChange={(event) => setConversion(event.target.checked)} />
              Create a Custom request from the published design.
            </label>}
          </fieldset>}
        </section>
        <div className="grid content-start gap-4">
          <section className={sections} aria-label="Design summary">
            <h2 className="font-serif text-2xl">{label}</h2>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt>Material</dt><dd>{shownMaterial}</dd><dt>Finish</dt><dd>Polished</dd><dt>Ring size</dt><dd>13</dd>
              <dt>Gemstones</dt><dd>No gemstones</dd><dt>Personalization</dt>
              <dd>{origin === "FROM_PRESET" ? "Fingerprint · Store capture" : "SoundWave · Recording deferred"}</dd>
            </dl>
            {editing && <fieldset className="flex flex-wrap gap-2"><legend>Metal for revised design</legend>
              {["18K yellow gold", "18K white gold"].map((choice) => <button key={choice} type="button" className={studioSelection}
                aria-pressed={material === choice} onClick={() => setMaterial(choice)}>{choice}</button>)}
            </fieldset>}
            <p className="text-sm">A jeweler assesses fit and manufacturing feasibility.</p>
            {(!request || editing) && <Button variant="customer-primary" disabled={origin === "FROM_PRESET" && !conversion} onClick={submit}>
              {editing ? "Submit revised fixture design" : "Request a quotation"}
            </Button>}
          </section>
          {request && <section className={sections} aria-label="Fixture assessment" id="fixture-assessment">
            <h2 className="font-serif text-2xl">{assessment ? "Technical assessment" : "Your design is with us."}</h2>
            <p role="status">Fixture request {request.binding.requestRevision} · {assessment?.state ?? "Pending assessment"}</p>
            {assessment?.state === "changes-required" && assessment.issues.map(({ message, suggestion }) =>
              <p key={message}>{message} {suggestion}</p>)}
            {assessment?.state === "feasible" && <p>{assessment.blank.kind === "NEW_BLANK" ? "New blank recommended" : "Existing stock recommended"}</p>}
            {!assessment && <a href="#fixture-assessment" className="w-fit underline underline-offset-4">Track my design</a>}
            {!assessment && <div className="flex flex-wrap gap-2">
              <Button variant="customer-secondary" onClick={() => setAssessment(dossierFixtureAssessment(request, false))}>Simulate changes required</Button>
              <Button variant="customer-secondary" onClick={() => setAssessment(dossierFixtureAssessment(request, true))}>Simulate feasibility</Button>
            </div>}
            {assessment?.state === "changes-required" && <Button variant="customer-secondary" onClick={() => setEditing(true)}>Refine my design</Button>}
            {assessment?.state === "feasible" && !quote && <Button variant="customer-secondary" onClick={issueQuote}>Simulate quotation issue</Button>}
          </section>}
          {quote && <QuoteSummary quote={quote} />}
          {quote && request && assessment && !editing && !receipt && <div className="grid gap-2">
            {quote.state === "issued" && quote.expiresAt > clock && !acceptance && <>
              <Button variant="customer-primary" onClick={() => {
                const now = clock + 1;
                const accepted = dossierFixtureAccept(request, assessment, quote, crypto.randomUUID(), now);
                if (accepted) { setClock(now); setAcceptance(accepted); } else setNotice("This quotation is no longer available.");
              }}>Accept quotation</Button>
              <div className="flex flex-wrap gap-2">
                <Button variant="customer-secondary" onClick={() => updateQuote("revision-requested")}>Request changes</Button>
                <Button variant="customer-secondary" onClick={() => updateQuote("declined")}>Decline</Button>
                <Button variant="customer-tertiary" onClick={() => setClock(quote.expiresAt)}>Simulate expiry</Button>
              </div>
            </>}
            {quote.expiresAt <= clock && !acceptance && <Button variant="customer-secondary" onClick={issueQuote}>Request updated quotation</Button>}
            {quote.state === "declined" && <p role="status">Quotation declined.</p>}
            {acceptance && <Button variant="customer-primary" onClick={() => setScreen("details")}>Continue to direct checkout</Button>}
          </div>}
          {requests.length > 1 && <details><summary>Earlier request revisions</summary>
            <ul>{requests.slice(0, -1).map((item) => <li key={item.binding.requestRevision}>{item.binding.requestRevision} · {item.design.title}</li>)}</ul>
          </details>}
          {earlierQuotes.length > 0 && <details><summary>Earlier quotations</summary>
            {earlierQuotes.map((item) => <QuoteSummary key={`${item.binding.requestRevision}:${item.binding.quoteVersion}`} quote={item} />)}
          </details>}
          {receipt && <p role="status">Simulated deposit recorded. The fixture design is locked.</p>}
          {notice && <p role="alert">{notice}</p>}
        </div>
      </div>
    </div>
  </main>;
}
