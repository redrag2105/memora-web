"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Bell } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { isOrderProgressNotification, orderProgressChanged } from "@/lib/orders/order-status-invalidation";
import { useDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import { cn } from "@/lib/utils";

type Notification = {
  notificationId: string; notificationType: string; title: string; body: string; createdAt: string;
  readAt?: string | null; actionPath?: string | null; referenceType?: string | null; referenceId?: string | null;
};
type Page = { data: Notification[]; meta: { nextCursor?: string | null; unreadCount: number } };
const formatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const base = "/api/account/notifications";
const changeEvents = ["notification.created", "notification.read", "notification.unread", "notification.read_all", "notification.deleted", "resync"];

function destination(entry: Notification) {
  const { actionPath, referenceType, referenceId } = entry;
  if (actionPath?.startsWith("/") && !/^\/\/|[\\%\u0000-\u001f\u007f]/.test(actionPath.split("?", 1)[0])) {
    const url = new URL(actionPath, "https://inbox.invalid");
    if (url.pathname === "/order-status") url.pathname = "/orders";
    const claim = /^\/claims\/([a-f0-9-]{36})\/?$/i.exec(url.pathname)?.[1];
    if (claim) return "/account/claims?claim=" + claim;
    if (url.origin === "https://inbox.invalid" &&
      (/^\/orders\/[a-f0-9-]{36}(?:\/delivery)?\/?$/i.test(url.pathname) ||
       ["/orders", "/profile", "/account/claims", "/account/memory"].includes(url.pathname))) {
      return url.pathname + url.search;
    }
  }
  if (!referenceId || !/^[A-Za-z0-9-]{1,128}$/.test(referenceId)) return;
  if (referenceType === "ORDER") return "/orders?order=" + referenceId;
  if (referenceType === "CLAIM") return "/account/claims?claim=" + referenceId;
}

export function NotificationInbox({ renew, onOpen, className, iconClassName = "size-4" }: {
  renew: () => Promise<boolean>; onOpen?: () => void; className?: string; iconClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  useDialogScrollLock(open);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [rows, setRows] = useState<Notification[]>();
  const [cursor, setCursor] = useState<string | null>();
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string>();
  const reader = useRef<AbortController | undefined>(undefined);
  const channel = useRef<EventSource | undefined>(undefined);

  const read = useCallback(async (signal: AbortSignal, path = "") => {
    const load = () => fetch(base + path, { signal, cache: "no-store", credentials: "same-origin", redirect: "error" });
    let response = await load();
    if (response.status === 401 && await renew() && !signal.aborted) response = await load();
    if (!response.ok) throw new Error("Inbox unavailable");
    return response.json();
  }, [renew]);

  const load = useCallback(async (next?: string) => {
    reader.current?.abort();
    const request = new AbortController();
    reader.current = request;
    const query = new URLSearchParams();
    if (unreadOnly) query.set("status", "unread");
    if (next) query.set("cursor", next);
    setLoading(true);
    setError("");
    try {
      const page: Page = await read(request.signal, query.size ? "?" + query : "");
      if (request.signal.aborted) return;
      setRows((current) => next && current
        ? Array.from(new Map([...current, ...page.data].map((entry) => [entry.notificationId, entry])).values()) : page.data);
      setCursor(page.meta.nextCursor);
      setCount(page.meta.unreadCount);
    } catch {
      if (!request.signal.aborted) setError("The inbox is unavailable. Try again.");
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, [unreadOnly, read]);

  useEffect(() => {
    const request = new AbortController();
    void read(request.signal, "/unread-count").then(({ data }) => setCount(data.unreadCount)).catch(() => undefined);
    return () => request.abort();
  }, [read]);

  useEffect(() => {
    if (!open) return;
    void load();
    return () => reader.current?.abort();
  }, [open, load]);

  const updateFromStream = useEffectEvent((signal: AbortSignal) => {
    if (open) void load();
    else void read(signal, "/unread-count").then(({ data }) => {
      if (!signal.aborted) setCount(data.unreadCount);
    }).catch(() => undefined);
  });

  useEffect(() => {
    let dismiss = false;
    let countRead: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let refresh: ReturnType<typeof setTimeout> | undefined;
    const refreshList = () => {
      window.clearTimeout(refresh);
      refresh = setTimeout(() => {
        countRead?.abort();
        countRead = new AbortController();
        updateFromStream(countRead.signal);
      }, 180);
    };
    const connect = () => {
      if (dismiss || document.hidden) return;
      const source = new EventSource(base + "/stream");
      channel.current = source;
      for (const event of changeEvents) source.addEventListener(event, refreshList);
      source.addEventListener("notification.created", (event: MessageEvent<string>) => {
        if (isOrderProgressNotification(event.data)) window.dispatchEvent(new Event(orderProgressChanged));
      });
      source.addEventListener("resync", () => window.dispatchEvent(new Event(orderProgressChanged)));
      source.addEventListener("unread_count", (event: MessageEvent<string>) => {
        try {
          const value = JSON.parse(event.data).unreadCount;
          if (Number.isSafeInteger(value) && value >= 0) setCount(value);
        } catch { /* REST will provide the count. */ }
      });
      source.addEventListener("error", () => {
        if (source.readyState !== EventSource.CLOSED) return;
        window.clearTimeout(retry);
        retry = setTimeout(() => {
          if (dismiss || channel.current !== source) return;
          const request = new AbortController();
          void read(request.signal, "/unread-count").then(() => {
            if (channel.current === source) connect();
          }).catch(() => undefined);
        }, 3000);
      });
      source.addEventListener("close", (event: MessageEvent<string>) => {
        source.close();
        window.clearTimeout(retry);
        let reason: string | undefined;
        try { reason = JSON.parse(event.data).reason; } catch { /* Reconnect after a delay. */ }
        retry = setTimeout(() => {
          if (dismiss || channel.current !== source) return;
          if (reason !== "TOKEN_INVALID") connect();
          else void renew().then((active) => {
            if (active && channel.current === source) connect();
          }).catch(() => undefined);
        }, reason === "STREAM_LIMIT" ? 30_000 : 3000);
      });
    };
    const sync = () => {
      window.clearTimeout(retry);
      channel.current?.close();
      connect();
      refreshList();
    };
    const visibility = () => {
      if (document.hidden) {
        channel.current?.close();
        channel.current = undefined;
        window.clearTimeout(retry);
      } else connect();
    };
    document.addEventListener("visibilitychange", visibility);
    connect();
    const account = getAccountSessionChannel();
    const onSession = ({ data }: MessageEvent<unknown>) => { if (data === accountSessionChanged) sync(); };
    account?.addEventListener("message", onSession);
    window.addEventListener(accountSessionChanged, sync);
    return () => {
      account?.removeEventListener("message", onSession);
      window.removeEventListener(accountSessionChanged, sync);
      dismiss = true;
      window.clearTimeout(retry);
      window.clearTimeout(refresh);
      countRead?.abort();
      document.removeEventListener("visibilitychange", visibility);
      channel.current?.close();
      channel.current = undefined;
    };
  }, [read, renew]);

  async function change(action: string, method: "PATCH" | "DELETE") {
    setSaving(action);
    setError("");
    try {
      const response = await fetch(base + "/" + action, { method, cache: "no-store", credentials: "same-origin", redirect: "error" });
      if (!response.ok) throw new Error("Inbox update failed");
      await load();
    } catch {
      setError("The inbox could not confirm that change. Refresh before trying again.");
    } finally {
      setSaving(undefined);
    }
  }

  return <Dialog open={open} onOpenChange={(value) => { if (value) onOpen?.(); setOpen(value); }}>
    <DialogTrigger asChild>
      <button type="button" className={cn(className,
        "relative h-11 w-9 shrink-0 border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:before:outline-2 focus-visible:before:outline-offset-2 focus-visible:before:outline-ring-accent")}
        aria-label={count ? `Notifications, ${count} unread` : "Notifications"}>
        <Bell aria-hidden="true" className={iconClassName} />{count > 0 && <span aria-hidden="true"
          className="pointer-events-none absolute -right-1 top-0.5 min-w-4 rounded-full bg-red-700 px-0.5 text-center text-[10px] leading-4 tracking-normal text-white">{count > 99 ? "99+" : count}</span>}
      </button>
    </DialogTrigger>
    <DialogContent appearance="customer" className="sm:max-w-xl" aria-describedby={undefined}>
      <DialogTitle>Notifications</DialogTitle>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant={unreadOnly ? "outline" : "default"} aria-pressed={!unreadOnly}
          disabled={!unreadOnly} onClick={() => { setUnreadOnly(false); setRows(undefined); }}>All</Button>
        <Button type="button" size="sm" variant={unreadOnly ? "default" : "outline"} aria-pressed={unreadOnly}
          disabled={unreadOnly} onClick={() => { setUnreadOnly(true); setRows(undefined); }}>Unread</Button>
        {count > 0 && <Button type="button" size="sm" variant="ghost" disabled={Boolean(saving)} onClick={() => void change("read-all", "PATCH")}>
          {saving === "read-all" ? "Updating…" : "Mark all as read"}
        </Button>}
      </div>
      <div className="min-h-32 max-h-[55dvh] overflow-auto" aria-busy={loading || Boolean(saving)}>
        {error && <div className="flex flex-wrap items-center gap-2"><p role="alert">{error}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void load()}>Refresh inbox</Button></div>}
        {!rows && !error && <div aria-label="Loading notifications" className="grid gap-2">
          <Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" />
        </div>}
        {rows && <ul className="divide-y divide-border">
          {rows.map((entry) => {
            const href = destination(entry);
            const mark = entry.notificationId + (entry.readAt ? "/unread" : "/read");
            return <li key={entry.notificationId} className="grid min-w-0 gap-1 py-3 wrap-anywhere">
              <p className="font-semibold">{entry.title}{!entry.readAt && <span className="ml-2 text-xs font-medium">Unread</span>}</p>
              <time dateTime={entry.createdAt} className="text-xs text-muted-foreground">{formatter.format(new Date(entry.createdAt))}</time>
              <p className="whitespace-pre-wrap">{entry.body}</p>
              <div className="flex flex-wrap items-center gap-1">
                {href && <Button asChild variant="outline" size="sm"><Link href={href} onClick={() => setOpen(false)}>Open</Link></Button>}
                <Button variant="ghost" size="sm" type="button" disabled={Boolean(saving)} onClick={() => void change(mark, "PATCH")}>
                  {saving === mark ? "Updating…" : entry.readAt ? "Mark unread" : "Mark read"}
                </Button>
                <Button variant="ghost" size="sm" type="button" disabled={Boolean(saving)} onClick={() => void change(entry.notificationId, "DELETE")}>
                  {saving === entry.notificationId ? "Removing…" : "Remove"}
                </Button>
              </div>
            </li>;
          })}
        </ul>}
        {rows?.length === 0 && !loading && !error && <p role="status">You&apos;re all caught up.</p>}
      </div>
      {cursor && <Button variant="outline" type="button" size="sm" className="justify-self-start" disabled={loading} onClick={() => void load(cursor)}>
        {loading ? "Loading…" : "Load older notifications"}
      </Button>}
    </DialogContent>
  </Dialog>;
}
