"use client";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  Gem,
  Search,
  SlidersHorizontal,
  X,
  Plus,
} from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { designStatuses } from "@/lib/catalog/design-progress";
import type { createPool } from "./scene";
import {
  matchingDesigns,
  designPageSize,
} from "@/lib/catalog/design-library-results";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import css from "./pool.module.css";

export type PoolDesign = {
  id: string;
  title: string;
  updatedAt: number;
  presentation: { status: (typeof designStatuses)[number] };
  privateShape?: { key: string; modelUrl: string; metalColor: string };
  preview?: DesignPreviewDescriptor;
  referencePreview?: boolean;
};
const markers = {
  "In progress": css.draft,
  "Design complete": css.done,
  "Awaiting quote": css.wait,
  "Quote ready": css.quoted,
  "Quote expired": css.declined,
  "Design not feasible": css.declined,
} as const;
type Engine = NonNullable<Awaited<ReturnType<typeof createPool>>>;
type Props = {
  designs: PoolDesign[];
  details: (design: PoolDesign) => ReactNode;
  menu: (design: PoolDesign) => ReactNode;
  owner: string;
  target: string | null;
  resume: boolean;
};
const edited = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
const pair = (n: number) => String(n).padStart(2, "0");

type Status = PoolDesign["presentation"]["status"] | "";
function initialView({ designs, target, owner, resume }: Props): {
  query: string;
  status: Status;
  page: number;
  index: number;
} {
  const linked = designs.findIndex((d) => d.id === target);
  if (linked >= 0)
    return {
      query: "",
      status: "" as Status,
      page: Math.floor(linked / designPageSize),
      index: linked % designPageSize,
    };
  try {
    const value = resume
      ? JSON.parse(sessionStorage.getItem("memora:pool:" + owner) || "null")
      : history.state?.designPool;
    if (value?.owner === owner && typeof value.query === "string") {
      const status = designStatuses.find((v) => v === value.status) ?? "";
      const rows = matchingDesigns(designs, value.query, status);
      const index = rows.findIndex((d) => d.id === value.id);
      const page =
        index >= 0
          ? Math.floor(index / designPageSize)
          : Math.max(
              0,
              Math.min(
                Math.ceil(rows.length / designPageSize) - 1,
                Number.isSafeInteger(value.page) ? value.page : 0,
              ),
            );
      return {
        query: value.query,
        status,
        page,
        index: index < 0 ? -1 : index % designPageSize,
      };
    }
  } catch {
    /* History is optional. */
  }
  return { query: "", status: "" as Status, page: 0, index: -1 };
}

export function DesignPool(props: Props) {
  const { designs, details, menu, owner } = props;
  const [start] = useState(() => initialView(props));
  const [query, setQuery] = useState(start.query);
  const [input, setInput] = useState(start.query);
  const [searching, setSearching] = useState(!!start.query);
  const [status, setStatus] = useState<Status>(start.status);
  const search = useRef<HTMLInputElement>(null);
  const magnifier = useRef<HTMLButtonElement>(null);
  const [rows, setRows] = useState(() =>
    matchingDesigns(designs, start.query, start.status).map((d) => d.id),
  );
  const initial = useRef(
    matchingDesigns(designs, start.query, start.status).slice(
      start.page * designPageSize,
      start.page * designPageSize + designPageSize,
    ),
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const [page, setPage] = useState(start.page);
  const [ready, setReady] = useState<boolean[]>();
  const [busy, setBusy] = useState(true);
  const [fallback, setFallback] = useState(false);
  const [message, setMessage] = useState("");
  const held = useRef<
    | {
        index: number;
        id: number;
        x: number;
        y: number;
        cx: number;
        cy: number;
      }
    | undefined
  >(undefined);
  const ignoreClick = useRef(false);
  const items = rows
    .slice(page * designPageSize, page * designPageSize + designPageSize)
    .map((id) => designs.find((d) => d.id === id)!);
  const [focused, setFocused] = useState(start.index);
  const selected = items[focused];
  const back = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  function inspect(i: number) {
    if (busy || selected || held.current) return;
    restore.current = document.activeElement as HTMLElement;
    setFocused(i);
    engine.current?.focus(i);
  }
  const close = useEffectEvent(closeSheet);
  function closeSheet() {
    held.current = undefined;
    engine.current?.focus(-1);
    setFocused(-1);
    const fresh = matchingDesigns(designs, query, status);
    if (fresh.length !== rows.length || fresh.some((d, i) => d.id !== rows[i]))
      void navigate(0, query, status);
    requestAnimationFrame(() =>
      restore.current?.focus({ preventScroll: true }),
    );
  }
  useEffect(() => {
    if (focused < 0) return;
    back.current?.focus({ preventScroll: true });
    function escape(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector(
          '[role="dialog"], [role="alertdialog"], [role="menu"]',
        )
      )
        close();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [focused]);
  const count = Math.ceil(rows.length / designPageSize);
  useEffect(() => {
    const view = { owner, page, query, status, id: selected?.id };
    try {
      history.replaceState({ ...history.state, designPool: view }, "");
      sessionStorage.setItem("memora:pool:" + owner, JSON.stringify(view));
    } catch {
      /* Storage is optional. */
    }
  }, [owner, page, query, status, selected?.id]);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const element = canvas.current!;
    const fail = () => {
      if (!signal.aborted) {
        engine.current = null;
        setFallback(true);
        setBusy(false);
        controller.abort();
      }
    };
    element.addEventListener("webglcontextlost", fail, { signal });
    void import("./scene")
      .then(async ({ createPool }) => {
        if (signal.aborted) return;
        const pool = await createPool(element, signal, () => held.current?.index);
        if (!pool || signal.aborted) return;
        engine.current = pool;
        await pool.page(
          initial.current,
          (valid) => {
            if (!signal.aborted) setReady(valid);
          },
          true,
        );
        if (!signal.aborted) {
          if (start.index >= 0) pool.focus(start.index);
          setBusy(false);
        }
      })
      .catch(fail);
    return () => {
      controller.abort();
      engine.current = null;
    };
  }, [start.index]);
  async function navigate(next: number, q = query, filter = status) {
    if (busy || held.current || next < 0) return;
    const result = matchingDesigns(designs, q, filter);
    if (next > 0 && next * designPageSize >= result.length) return;
    const group = result.slice(
      next * designPageSize,
      next * designPageSize + designPageSize,
    );
    function commit() {
      setQuery(q);
      setStatus(filter);
      setRows(result.map((d) => d.id));
      setPage(next);
      setMessage(
        result.length +
          " designs. " +
          (result.length
            ? "Page " +
              (next + 1) +
              " of " +
              Math.ceil(result.length / designPageSize)
            : ""),
      );
    }
    const pool = engine.current;
    if (
      !pool ||
      fallback ||
      (items.length === group.length &&
        group.every((d, i) => items[i]?.id === d.id))
    ) {
      commit();
      return;
    }
    setBusy(true);
    try {
      await pool.page(
        group,
        (valid) =>
          flushSync(() => {
            commit();
            setReady(valid);
          }),
        false,
      );
    } finally {
      setBusy(false);
    }
  }
  function closeSearch() {
    if (busy) return;
    magnifier.current?.focus({ preventScroll: true });
    setSearching(false);
    setInput("");
    void navigate(0, "", status);
  }
  function reset() {
    if (busy) return;
    setInput("");
    setSearching(false);
    void navigate(0, "", "");
  }
  function drag(e: PointerEvent<HTMLButtonElement>) {
    const p = held.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!ignoreClick.current && Math.hypot(dx, dy) <= 4) return;
    ignoreClick.current = true;
    engine.current?.turn(p.index, dx, dy, p.x - p.cx, p.y - p.cy);
    p.x = e.clientX;
    p.y = e.clientY;
  }
  return (
    <section
      className={css.pool}
      data-pool=""
      data-focused={!!selected || undefined}
      data-fallback={fallback || undefined}
      data-count={items.length}
      data-busy={busy}
      aria-label="My designs"
    >
      <canvas ref={canvas} hidden={fallback} aria-hidden />
      <div className={css.focusTarget} data-focus-target="" aria-hidden />
      <div className={css.center} inert={!!selected}>
        <h1>
          My <em>designs</em>
        </h1>
        <div className={css.links} data-searching={searching || undefined}>
          <div className={css.launcher} inert={searching}>
            <StorefrontLink href="/design">
              <Plus size={19} /> New design
            </StorefrontLink>
          </div>
          <form
            role="search"
            className={css.find}
            onKeyDown={(e) => {
              if (searching && e.key === "Escape" && !e.nativeEvent.isComposing && !busy) {
                e.preventDefault();
                closeSearch();
              }
            }}
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              if (searching) void navigate(0, input.trim(), status);
              else {
                flushSync(() => setSearching(true));
                search.current?.focus({ preventScroll: true });
              }
            }}
          >
            <button ref={magnifier} type="submit" disabled={busy} aria-expanded={searching}
              aria-label="Search designs" title="Search designs">
              <Search size={19} />
            </button>
            <input
              ref={search}
              inert={!searching}
              value={input}
              maxLength={160}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search designs"
              aria-label="Design name"
              enterKeyHint="search"
            />
            <button
              type="button"
              inert={!searching}
              aria-label="Close search"
              disabled={busy}
              onClick={closeSearch}
            >
              <X size={17} />
            </button>
          </form>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={busy}
                title="Filter by status"
                aria-label="Filter by status"
                data-filtered={!!status || undefined}
              >
                <SlidersHorizontal size={18} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className={css.filters}
              align="end"
              sideOffset={8}
            >
              <DropdownMenuRadioGroup
                value={status || "all"}
                onValueChange={(v) =>
                  void navigate(
                    0,
                    query,
                    designStatuses.find((s) => s === v) ?? "",
                  )
                }
              >
                <DropdownMenuRadioItem value="all">
                  All statuses
                </DropdownMenuRadioItem>
                {designStatuses.map((s) => (
                  <DropdownMenuRadioItem key={s} value={s}>
                    {s}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {(query || status) && (
          <button
            className={css.reset}
            type="button"
            onClick={reset}
            disabled={busy}
            aria-label="Clear search and filters"
          >
            {rows.length
              ? [status, query && "“" + query + "”", rows.length]
                  .filter(Boolean)
                  .join(" · ")
              : "No matching designs · Clear"}{" "}
            <X size={14} />
          </button>
        )}
      </div>
      <div className={css.labels} data-labels="">
        {items.map((d, i) => {
          const tone = markers[d.presentation.status];
          const enabled = !fallback && !!ready?.[i];
          return (
            <div
              className={css.item}
              key={d.id}
              inert={!!selected && i !== focused}
              data-slot-index={i}
            >
              <button
                type="button"
                className={css.rotate}
                data-design-id={d.id}
                data-rotate={enabled}
                aria-disabled={busy}
                aria-label={
                  (enabled ? "Drag or use arrow keys to rotate. " : "") +
                  "View " +
                  d.title +
                  (d.referencePreview ? " · Reference shape" : "")
                }
                onPointerDown={(e) => {
                  if (!enabled || busy || held.current || e.button !== 0)
                    return;
                  ignoreClick.current = false;
                  const box = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  held.current = {
                    index: i,
                    x: e.clientX,
                    y: e.clientY,
                    id: e.pointerId,
                    cx: box.left + box.width / 2,
                    cy: box.top + box.height / 2,
                  };
                }}
                onPointerMove={drag}
                onLostPointerCapture={(e) => {
                  if (held.current?.id === e.pointerId)
                    held.current = undefined;
                }}
                onKeyDown={(e) => {
                  if (
                    !enabled ||
                    busy ||
                    ![
                      "ArrowUp",
                      "ArrowDown",
                      "ArrowLeft",
                      "ArrowRight",
                    ].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  engine.current?.turn(
                    i,
                    e.key === "ArrowRight"
                      ? 22
                      : e.key === "ArrowLeft"
                        ? -22
                        : 0,
                    e.key === "ArrowUp" ? -22 : e.key === "ArrowDown" ? 22 : 0,
                  );
                }}
                onClick={(e) => {
                  if (!busy && (!ignoreClick.current || e.detail === 0))
                    inspect(i);
                }}
              >
                {!enabled && <Gem size={51} strokeWidth={1} aria-hidden />}
              </button>
              <button
                type="button"
                className={css.label}
                inert={!!selected}
                aria-disabled={busy}
                onClick={() => {
                  if (!busy) inspect(i);
                }}
              >
                <em title={d.title}>{d.title}</em>
                <span className={tone}>{d.presentation.status}</span>
              </button>
            </div>
          );
        })}
      </div>
      {count > 1 && (
        <nav inert={!!selected} className={css.pages} aria-label="Design pages">
          <button
            type="button"
            onClick={() => navigate(page - 1)}
            aria-label="Previous designs"
            aria-disabled={busy || !page}
          >
            <ArrowLeft />
          </button>
          <span>
            {pair(page + 1)}
            <i />
            {pair(count)}
          </span>
          <button
            type="button"
            onClick={() => navigate(page + 1)}
            aria-label="Next designs"
            aria-disabled={busy || page === count - 1}
          >
            <ArrowRight />
          </button>
        </nav>
      )}
      {selected && (
        <div className={css.focusLayout}>
          <aside
            className={css.sheet}
            data-lenis-prevent=""
            aria-labelledby="pool-title"
            data-design-sheet=""
          >
            <div className={css.intro}>
              <button
                type="button"
                ref={back}
                className={css.back}
                onClick={closeSheet}
              >
                <ArrowLeft size={19} /> My designs
              </button>
              <time dateTime={new Date(selected.updatedAt).toISOString()}>
                Updated {edited.format(selected.updatedAt)}
              </time>
              {menu(selected)}
            </div>
            <p
              className={`${css.stage} ${markers[selected.presentation.status]}`}
            >
              {selected.presentation.status}
            </p>
            <h2
              id="pool-title"
              data-long={selected.title.length > 12 || undefined}
            >
              <em>{selected.title}</em>
            </h2>
            {details(selected)}
          </aside>
        </div>
      )}
      <span role="status" className="sr-only">
        {message}
      </span>
    </section>
  );
}
