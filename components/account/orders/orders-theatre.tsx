"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, CircleCheck, CircleDot, CircleHelp, CircleX, Clock3, Search, SlidersHorizontal, X } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Skeleton } from "@/components/ui/skeleton";
import { orderListLimit, type AccountOrdersPage } from "@/lib/account-orders";
import type { CollectionIssue } from "@/lib/customer-collection";
import { orderTabs } from "@/lib/orders/order-customer-status";
import { orderHistoryPageLimit } from "@/lib/orders/order-history";
import { defaultGalleryQuery, filterOrderHistory, galleryDates, galleryHref, galleryOrderDate, gallerySorts,
  matchingRing, readGalleryQuery, validGalleryRange, validOrderSearch, type GalleryQuery } from "@/lib/orders/order-gallery-query";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { OrderMessage, OrderRetry } from "./order-access";
import { useGuestOrderArtwork, useOrderGalleryData, useOrderJournalDesigns } from "./order-gallery-client";
import { clearOrderGalleryReturn, openGalleryOrder, readOrderGalleryReturn, useOrdersLocation, writeGalleryQuery } from "./order-gallery-navigation";
import { describeOrderExhibit, OrderAmount } from "./order-journal-row";
import { OrderDate, OrderSelect } from "./order-fields";
import { OrderPagination } from "./order-gallery-controls";
import { OrderReel } from "./order-reel";
import { OrderTide } from "./order-tide";
import { useOrderMotion } from "./use-order-motion";
import { OrderTurntable, useWarmOrderModels } from "./order-turntable";
import s from "./orders-theatre.module.css";

// Stable positions let each ring keep its own orientation as focus moves within a set.
const startingAngles = [[0, .24], [-1.32, -.5], [-.48, .58], [-1.47, -.18]] as const;

type Order = AccountOrdersPage["orders"][number];
const formatDate = (order: Order) => galleryOrderDate.format(new Date(order.createdAt));
const fields = [["tab", "Status", orderTabs], ["dates", "Ordered", galleryDates], ["sort", "Sort by", gallerySorts]] as const;
const statusIcons = { warning: Clock3, progress: CircleDot, success: CircleCheck, error: CircleX, neutral: CircleHelp };

function Refine({ query, update }: { query: GalleryQuery; update: (change: Partial<GalleryQuery>) => void }) {
  return <>
    <div className={s.filters}>
      {fields.map(([key, label, options]) => <OrderSelect key={key} label={label} value={query[key]}
        options={options} onChange={value => update({ [key]: value })} />)}
    </div>
    <div className={s.fold} inert={query.dates !== "custom"} aria-hidden={query.dates !== "custom"}><div>
      <div className={s.dates}>
        <OrderDate label="From" value={query.from} max={query.to} onChange={from => update({ from })} />
        <OrderDate label="To" value={query.to} min={query.from} onChange={to => update({ to })} />
        {query.from && query.to && !validGalleryRange(query.from, query.to) && <p role="alert">Check the date range.</p>}
      </div>
    </div></div>
  </>;
}

export function OrdersTheatre({ initial, guest, trackGuest, onAccessLost }: {
  initial: AccountOrdersPage; guest: boolean; trackGuest: boolean; onAccessLost: (issue: CollectionIssue) => void;
}) {
  const location = useOrdersLocation();
  const urlQuery = readGalleryQuery(new URLSearchParams(location));
  const [restore] = useState(() => readOrderGalleryReturn());
  const [query, setQuery] = useState(urlQuery);
  const [searching, setSearching] = useState(() => restore?.ordersFocus ? !restore.ordersFromPreview : galleryHref(urlQuery, guest) !== galleryHref(defaultGalleryQuery, guest));
  const [refine, setRefine] = useState(false);
  const [selection, setSelection] = useState({ id: restore?.ordersFocus ?? "", ring: restore?.ordersRing ?? 0 });
  const [through, setThrough] = useState(Math.max(orderListLimit, urlQuery.page * orderListLimit));
  const [page, setPage] = useState(initial.totalPages > orderHistoryPageLimit ? urlQuery.page : 1);
  const [paged, setPaged] = useState(initial.totalPages > orderHistoryPageLimit);
  const host = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const returning = useRef(Boolean(restore?.ordersFocus));
  const before = useRef<Map<Element, DOMRect> | null>(null);
  const hover = useRef<number | undefined>(undefined);
  const stopHover = useCallback(() => {
    window.clearTimeout(hover.current);
    hover.current = undefined;
  }, []);
  useLayoutEffect(() => stopHover, [query, searching, refine, stopHover]);
  const data = useOrderGalleryData(guest, initial, undefined, { ...defaultGalleryQuery, page }, onAccessLost,
    !paged && initial.totalPages > 1);
  const base = data.page ?? initial;
  const orders = data.history ?? base.orders;
  const lookup = searching && query.q.trim().length > 0;
  const reveal = useCallback((n: number) => setThrough(previous => Math.max(previous, Math.ceil(n / orderListLimit) * orderListLimit)), []);
  const selectedIndex = orders.findIndex(order => order.id === selection.id);
  const validDates = query.dates !== "custom" || validGalleryRange(query.from, query.to);
  const applied = validDates ? query : { ...query, dates: "all" as const };
  const unsearched = filterOrderHistory(orders, applied);
  const end = searching ? Math.max(0, ...unsearched.orders.map(order => orders.indexOf(order) + 1)) : 0;
  const limit = Math.max(through, Math.ceil(Math.max(end, selectedIndex + 1) / orderListLimit) * orderListLimit);
  const previewPage = { ...base, orders: lookup ? orders : orders.slice(0, limit) };
  const journal = useOrderJournalDesigns(guest ? undefined : previewPage);
  const artwork = useGuestOrderArtwork(guest ? previewPage : undefined, onAccessLost);
  const designs = guest ? artwork.artwork : journal.orders;
  const loading = guest ? artwork.loading : journal.loading;
  const designFor = (order: Order) => designs?.get(order.id.toLowerCase());
  const result = lookup ? filterOrderHistory(orders, applied, new Date(), designs) : unsearched;
  const visible = result.orders;
  // A refresh can empty the current page. Keep hooks stable until the recovery view below.
  const active = searching && visible.length ? visible.find(order => order.id === selection.id) ?? visible[0] : orders[Math.max(0, selectedIndex)] ?? initial.orders[0];
  const design = designFor(active);
  const { title, tone, action, ringCountLabel, rings } = describeOrderExhibit(active, design);
  const match = matchingRing(rings, query.q);
  const index = selection.id === active.id && rings[selection.ring] ? selection.ring : Math.max(0, match);
  const ring = rings[index];
  const start = index - index % startingAngles.length;
  const group = rings.slice(start, start + startingAngles.length);
  const nextSet = start + group.length < rings.length ? start + group.length : 0;
  const StatusIcon = statusIcons[tone];
  const name = ring?.templateName || ringCountLabel;
  const parts = name.split(/\s+[·–—-]\s+/);
  const [first, ...other] = parts.length > 1 && parts[0].length <= 18 ? parts : name.split(" ");
  const filters = fields.filter(([key]) => query[key] !== defaultGalleryQuery[key]).length;
  const count = data.history?.length ?? base.total ?? orders.length;
  const position = orders.indexOf(active);
  const missing = lookup && !loading && orders.some(order => (designFor(order)?.rings.length ?? 0) < order.itemsCount);

  useOrderMotion(host, rows, searching, [active.id, index, name, ring?.materialName, ring?.targetSize, title, action, active.totalAmount, rings.length].join("|"),
    visible.map(order => order.id).join(","), group.length);
  const neighbours = searching ? visible : orders;
  const at = neighbours.indexOf(active);
  useWarmOrderModels([-1, 1].map(delta => {
    const adjacent = neighbours[at + delta];
    return adjacent && designFor(adjacent)?.rings[0]?.preview;
  }));

  function select(order: Order, ringIndex = 0) {
    stopHover();
    setSelection(previous => previous.id === order.id && previous.ring === ringIndex ? previous : { id: order.id, ring: ringIndex });
  }
  function update(change: Partial<GalleryQuery>) {
    const next = { ...query, page: 1, ...change };
    setQuery(next);
    if (change.q !== undefined) select(active, change.q ? Math.max(0, matchingRing(rings, change.q)) : index);
    if (next.dates !== "custom" || validGalleryRange(next.from, next.to)) {
      writeGalleryQuery({ ...next, q: validOrderSearch(next.q) ? next.q : "" }, guest, true);
    }
    if (rows.current) rows.current.scrollTop = 0;
  }
  function toggle(open: boolean, order = active, ringIndex = index) {
    before.current = new Map(Array.from(host.current!.querySelectorAll("[data-travel]"), n => [n, n.getBoundingClientRect()]));
    select(order, ringIndex);
    setSearching(open);
    if (open) {
      const newPage = filterOrderHistory(orders, { ...defaultGalleryQuery, focusId: order.id }).page;
      setQuery({ ...defaultGalleryQuery, page: newPage });
      reveal(newPage * orderListLimit);
    } else {
      setQuery(defaultGalleryQuery);
      setRefine(false);
      writeGalleryQuery(defaultGalleryQuery, guest, true);
    }
  }

  useLayoutEffect(() => {
    const previous = before.current;
    if (!previous) return;
    before.current = null;
    if (searching && rows.current) {
      const list = rows.current;
      const row = list.querySelector<HTMLElement>('[aria-current="true"]');
      if (row) {
        let first = row;
        const top = row.offsetTop + row.offsetHeight <= list.clientHeight ? 0 :
          row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
        while (first.previousElementSibling instanceof HTMLElement && first.previousElementSibling.offsetTop >= top) {
          first = first.previousElementSibling;
        }
        list.scrollTop = first.offsetTop;
      }
    }
    (searching ? input : launcher).current?.focus({ preventScroll: true });
    if (prefersReducedMotion()) return;
    // One layout read per shared element at each end. A reversal starts at the current painted pose.
    const nodes = Array.from(host.current!.querySelectorAll<HTMLElement>("[data-travel]"));
    nodes.forEach(node => node.getAnimations().filter(animation => animation.id === "orders-travel").forEach(animation => animation.cancel()));
    const next = nodes.map(node => node.getBoundingClientRect());
    nodes.forEach((node, i) => {
      const a = previous.get(node), b = next[i];
      if (!a?.width || !b.width) return;
      const dx = a.left + a.width / 2 - b.left - b.width / 2;
      const dy = a.top + a.height / 2 - b.top - b.height / 2;
      const scale = a.height / b.height;
      node.animate([{ transform: "translate(" + dx + "px," + dy + "px) scale(" + scale + ")" }, { transform: "none" }],
        { id: "orders-travel", duration: 800, easing: "cubic-bezier(.77,0,.175,1)" });
    });
  }, [searching]);

  useLayoutEffect(() => {
    if (!returning.current || selectedIndex < 0) return;
    const target = host.current?.querySelector<HTMLElement>(searching ? '[aria-current="true"] a' : "[data-open-order]");
    if (!target) return;
    returning.current = false;
    clearOrderGalleryReturn();
    window.scrollTo({ top: restore?.ordersScroll ?? 0, behavior: "instant" });
    target.focus({ preventScroll: true });
    if (searching) target.scrollIntoView({ block: "nearest" });
  }, [restore, searching, selectedIndex, visible]);

  function open(order: Order, stage: boolean, ringIndex: number) {
    openGalleryOrder(stage ? defaultGalleryQuery : query, guest, order.id, stage, ringIndex, designFor(order)?.rings[ringIndex]?.itemNo);
  }
  const jump = (next: number) => { setPage(next); setSelection({ id: "", ring: 0 }); };
  if (!orders.length) return <OrderMessage scene="empty" guest={guest} title={<>No orders <em>here</em></>}
    description={page > 1 ? "This page is empty. Return to your latest orders." : "Refresh to check for new orders."}>
    {page > 1 ? <button onClick={() => jump(1)}>Back to first page</button> :
      <OrderRetry pending={data.retrying} onClick={data.retry}>Refresh orders</OrderRetry>}
  </OrderMessage>;
  const failure = data.state === "limited" || data.state === "error" || data.stale;
  return <section ref={host} className={s.world} data-search={searching} data-concierge-block={searching || undefined} aria-label={guest ? "Guest orders" : "My orders"}
    onKeyDown={event => {
      if (event.key === "Escape" && searching && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) {
        toggle(false);
      }
    }}>
    <OrderTide className={s.tide} orderId={active.id} />
    <div className={s.top} inert={searching}>
      <h1>{guest ? "Guest orders" : "My orders"} <sup>{count}</sup></h1>
      {guest ? <StorefrontLink href="/orders" className={s.guest} prefetch={false}>View account orders <ArrowUpRight size={15} /></StorefrontLink>
        : trackGuest && <StorefrontLink href="/orders?view=guest" className={s.guest}>Track a guest order <ArrowUpRight size={15} /></StorefrontLink>}
      <button ref={launcher} className={s.launch} onClick={() => toggle(true)} aria-expanded={searching}>
        <Search size={18} /> Find an order <SlidersHorizontal size={16} />
      </button>
    </div>
    <div className={s.model} data-pieces={group.length}>
      {ring ? group.map((piece, slot) => {
        const position = start + slot;
        const choose = () => { if (position !== index) select(active, position); };
        return <div key={slot} className={s.piece} data-selected={index === position}
          onPointerDownCapture={choose} onFocus={choose}>
          <OrderTurntable ring={piece} orbit={group.length > 1 ? startingAngles[slot] : undefined} number={position + 1} />
        </div>;
      }) : <div className={s.unavailable}>{loading ? "Loading ring…" : "Preview unavailable"}</div>}
    </div>
    <div className={s.copy} data-order-copy aria-live="polite" aria-atomic="true">
      <p className={s.code} data-travel>{active.orderNo} <time>{formatDate(active)}</time></p>
      <h2 data-length={name.length > 30 ? "long" : name.length > 17 ? "medium" : "short"} title={name}>
        {loading && !ring ? <Skeleton tone="inverse" className="h-24 w-full" /> : <><em data-travel>{first}</em> <span data-travel>{other.join(" ")}</span></>}
      </h2>
      <p className={s.config} data-travel>{[ring?.materialName, ring?.targetSize && "Size " + ring.targetSize].filter(Boolean).join(" · ")}</p>
      {rings.length > 1 && <div className={s.picker} data-travel>
        <button className={s.step} aria-label="Previous ring" disabled={!index} onClick={() => select(active, index - 1)}><ChevronLeft size={18} /></button>
        <OrderSelect label="Ring in order" value={String(index)} onChange={value => select(active, Number(value))}
          options={rings.map((item, i) => [String(i), `Ring ${i + 1} · ${item.templateName}`] as const)}>
          <span>Ring </span>{index + 1} / {rings.length}
        </OrderSelect>
        <button className={s.step} aria-label="Next ring" disabled={index === rings.length - 1} onClick={() => select(active, index + 1)}><ChevronRight size={18} /></button>
        {rings.length > group.length && <button className={s.more} onClick={() => select(active, nextSet)}
          aria-label={`Show rings ${nextSet + 1} to ${Math.min(nextSet + startingAngles.length, rings.length)} of ${rings.length}`}>
          <span key={nextSet}>{nextSet === 0 ? <><span>Back to </span>1–{startingAngles.length}</> : <>+{rings.length - nextSet} <span>more</span></>}</span>
        </button>}
      </div>}
      <div className={s.actions} inert={searching} data-travel data-order-actions>
        <p aria-live="polite" aria-atomic="true">
          <span className={s.status} data-tone={tone}><StatusIcon aria-hidden />{title}</span>
          {active.totalAmount !== null && <strong><OrderAmount order={active} /></strong>}
        </p>
        <StorefrontLink data-open-order href={galleryHref(defaultGalleryQuery, guest, active.id)} scroll={false} prefetch={false}
          onNavigate={event => { event.preventDefault(); open(active, true, index); }}>{action} <ArrowUpRight /></StorefrontLink>
      </div>
    </div>
    <div className={s.bottom} inert={searching}>
      <OrderReel orders={orders} current={position} designs={designs} select={i => select(orders[i])} loadThrough={reveal}
        previousPage={paged && page > 1 ? () => jump(page - 1) : undefined}
        nextPage={paged && page < initial.totalPages ? () => jump(page + 1) : undefined} />
    </div>
    <div ref={panel} className={s.panel} inert={!searching} aria-label="Find an order" role="search" data-lenis-prevent>
      <div className={s.bar}>
        <div className={s.searchBox}><Search size={18} /><input type="text" inputMode="search" ref={input} placeholder="Ring or order number" aria-label="Ring or order number"
          maxLength={120} value={query.q} onChange={event => update({ q: event.target.value })} />
          {query.q && <button type="button" aria-label="Clear search" onClick={() => { update({ q: "" }); input.current?.focus(); }}><X size={16} /></button>}
        </div>
        <button onClick={() => setRefine(!refine)} aria-expanded={refine} aria-label="Refine"><SlidersHorizontal size={16} /><span>Refine</span>
          {filters > 0 && <sup key={filters}>{filters}</sup>}</button>
        <button aria-label="Close search" onClick={() => toggle(false)}><X size={20} /></button>
      </div>
      <div className={s.fold} inert={!refine} aria-hidden={!refine}><div><Refine query={query} update={update} /></div></div>
      <div className={s.count} aria-live="polite">
        <span key={result.total}>{result.total} {result.total === 1 ? "order" : "orders"}</span>
        {lookup && loading && " · Checking ring names…"}
        {(visible.length > 0 || loading) && (filters > 0 || query.q) && <button onClick={() => update(defaultGalleryQuery)}>Clear filters <X size={14} /></button>}
      </div>
      {missing && <p className={s.warning}>Some ring names are unavailable. Try the order number.</p>}
      {paged && <div className={s.warning}>Searching this page <OrderPagination page={page} total={initial.totalPages} select={jump} /></div>}
      <div ref={rows} className={s.rows}>
        {visible.map((order, i) => {
          const record = designFor(order);
          const info = describeOrderExhibit(order, record);
          const found = Math.max(0, matchingRing(info.rings, query.q));
          const item = info.rings[found];
          const current = order.id === active.id;
          const chosen = current ? index : found;
          return <div key={order.id} className={s.row} data-result={order.id} aria-current={current}
            onPointerLeave={stopHover}
            onPointerMove={event => {
              // A row sliding beneath the pointer is not a request to change orders.
              if (current || event.pointerType !== "mouse" || !(event.movementX || event.movementY)) return;
              if (panel.current?.getAnimations().length || event.currentTarget.getAnimations().length) return;
              stopHover();
              hover.current = window.setTimeout(() => select(order, found), 220);
            }}>
            <button type="button" onFocus={event => { if (!current && event.currentTarget.matches(":focus-visible")) select(order, found); }} onClick={() => toggle(false, order, chosen)}>
              <em key={i}>{String((result.page - 1) * orderListLimit + i + 1).padStart(2,"0")}</em>
              <span><small>{order.orderNo}　{formatDate(order)}</small>
                <b key={item?.templateName}>{item?.templateName ?? info.ringCountLabel} {item && order.itemsCount > 1 && <sup>+{order.itemsCount - 1}</sup>}</b></span>
              <span>{order.totalAmount !== null && <OrderAmount order={order} />}<small data-tone={info.tone}>{info.title}</small></span>
            </button>
            <StorefrontLink href={galleryHref(query, guest, order.id)} aria-label={info.action + " " + order.orderNo}
              prefetch={false} scroll={false} onNavigate={event => { event.preventDefault(); open(order, false, chosen); }}><ArrowUpRight size={19} /></StorefrontLink>
          </div>;
        })}
        {!visible.length && !loading && <div className={s.empty} role="status">
          <h2>No matching <em>orders</em></h2>
          <p>Try another ring name or order number, or clear your filters.</p>
          <button onClick={() => { update(defaultGalleryQuery); input.current?.focus(); }}>Show all orders</button>
        </div>}
        <OrderPagination page={result.page} total={result.totalPages} select={next => { update({ page: next }); reveal(next * orderListLimit); }} />
      </div>
    </div>
    {(failure || data.state === "loading") && <div role="status" className={s.feedback}>
      {failure ? <>Couldn’t load the full history. <button disabled={data.retrying} onClick={data.retry}>{data.retrying ? "Checking…" : "Retry"}</button>
        {!paged && <button onClick={() => setPaged(true)}>Browse by page</button>}</> : "Loading orders…"}
    </div>}
  </section>;
}
