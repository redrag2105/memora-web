
"use client";
import React, { memo, useCallback } from "react";

import Image from "next/image";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Ban,
  Clock3,
  Ellipsis,
  KeyRound,
  LogIn,
  PencilLine,
  Plus,
  ReceiptText,
  Smartphone,
  Unlock,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { cn } from "@/lib/utils";
import { RowCard } from "@/components/shared/RowCard";
import { SearchBar } from "@/components/shared/search-bar";
import { ViewToggle } from "@/components/shared/view-toggle";
import { BulkActionBar } from "@/components/dashboard/products";
import { Badge } from "@/components/ui/badge";
import { UnifiedBadge } from "@/components/shared/UnifiedBadge";
import { WorkspaceBadge } from "@/components/shared/workspace-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog";
import {
  initialUsers,
  paymentTone,
  roleLabels,
  roleTone,
  type DirectoryUser,
  type UserRole,
  type UserStatus,
} from "../admin-workspace-data";

// Memoized filter/search/toggle row
interface FilterRowProps {
  search: string;
  setSearch: React.Dispatch<React.SetStateAction<string>>;
  segmentFilter: UserSegment;
  setSegmentFilter: React.Dispatch<React.SetStateAction<UserSegment>>;
  roleFilter: UserRole | "all";
  setRoleFilter: React.Dispatch<React.SetStateAction<UserRole | "all">>;
  viewMode: ViewMode;
  setViewMode: React.Dispatch<React.SetStateAction<ViewMode>>;
  roleLabels: Record<string, React.ReactNode>;
}

const FilterRow = memo(function FilterRow({
  search,
  setSearch,
  segmentFilter,
  setSegmentFilter,
  roleFilter,
  setRoleFilter,
  viewMode,
  setViewMode,
  roleLabels,
}: FilterRowProps) {
  const handleSearch = useCallback((v: string) => setSearch(v), [setSearch]);
  const handleSegment = useCallback((v: UserSegment) => setSegmentFilter(v), [setSegmentFilter]);
  const handleRole = useCallback((v: UserRole | "all") => setRoleFilter(v), [setRoleFilter]);
  const handleViewMode = useCallback((v: ViewMode) => setViewMode(v), [setViewMode]);
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <SearchBar
        value={search}
        onChange={handleSearch}
        placeholder="Search name, email, id..."
        className="max-w-sm flex-1"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Select value={segmentFilter} onValueChange={handleSegment}>
          <SelectTrigger className="h-10 w-40 bg-white/80">
            <SelectValue placeholder="Segment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            <SelectItem value="customers">Customers</SelectItem>
            <SelectItem value="team">Team</SelectItem>
          </SelectContent>
        </Select>
        <Select value={roleFilter} onValueChange={handleRole}>
          <SelectTrigger className="h-10 w-40 bg-white/80">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {Object.entries(roleLabels).map(([key, label]) => (
              <SelectItem key={key} value={key}>{label as React.ReactNode}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ViewToggle
          viewMode={viewMode}
          onViewModeChange={handleViewMode}
          className="rounded-lg border border-ink/6 bg-white/70 p-1.5"
          size="md"
        />
      </div>
    </div>
  );
});

type ViewMode = "grid" | "list";
type UserSegment = "all" | "customers" | "team";
type PanelMode = null | "detail" | "edit" | "create";

const emptyDraft: DirectoryUser = {
  id: "",
  name: "",
  email: "",
  avatar: "https://lh3.googleusercontent.com/a/default-user",
  role: "customer",
  status: "active",
  lastLogin: "never",
  iotDevices: [],
  paymentHistory: [],
  activityLog: [],
};

function isDraftEqual(a: DirectoryUser, b: DirectoryUser) {
  return (
    a.name === b.name &&
    a.email === b.email &&
    a.role === b.role &&
    a.status === b.status
  );
}

export function AdminCustomersTeamScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const [users, setUsers] = useState<DirectoryUser[]>(initialUsers);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [segmentFilter, setSegmentFilter] = useState<UserSegment>("all");
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [panelMode, setPanelMode] = useState<PanelMode>(null);
  const [panelUserId, setPanelUserId] = useState<string | null>(null);
  const [draftUser, setDraftUser] = useState<DirectoryUser>(emptyDraft);
  const [pendingDeleteUser, setPendingDeleteUser] = useState<DirectoryUser | null>(null);
  const [bulkBanDialogOpen, setBulkBanDialogOpen] = useState(false);
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  const pendingActionRef = useRef<(() => void) | null>(null);
  const pendingHrefRef = useRef<string | null>(null);

  const listAreaRef = useRef<HTMLDivElement>(null);
  const panelWrapperRef = useRef<HTMLDivElement>(null);
  const panelContentRef = useRef<HTMLDivElement>(null);

  const filteredUsers = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    return users.filter((user) => {
      const bySegment =
        segmentFilter === "all" ||
        (segmentFilter === "customers" && user.role === "customer") ||
        (segmentFilter === "team" && user.role !== "customer");
      const byRole = roleFilter === "all" || roleFilter === user.role;
      const bySearch =
        !query ||
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.id.toLowerCase().includes(query);
      return bySegment && byRole && bySearch;
    });
  }, [deferredSearch, roleFilter, segmentFilter, users]);

  const selectedUsers = useMemo(() => users.filter((user) => selectedIds.has(user.id)), [users, selectedIds]);

  const selectedUser = useMemo(() => {
    if (!panelUserId) return null;
    return users.find((user) => user.id === panelUserId) ?? null;
  }, [panelUserId, users]);

  const isEditingOrCreating = panelMode === "edit" || panelMode === "create";
  const isDraftDirty = useMemo(() => {
    if (panelMode === "create") return !isDraftEqual(draftUser, emptyDraft);
    if (panelMode === "edit" && selectedUser) return !isDraftEqual(draftUser, selectedUser);
    return false;
  }, [draftUser, panelMode, selectedUser]);

  const allSelected = filteredUsers.length > 0 && filteredUsers.every((user) => selectedIds.has(user.id));
  const someSelected = filteredUsers.some((user) => selectedIds.has(user.id)) && !allSelected;

  useGSAP(
    () => {
      const blocks = document.querySelectorAll("[data-admin-block]");
      if (!blocks.length) return;
      gsap.fromTo(
        blocks,
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.32, stagger: 0.04, ease: "power2.out" },
      );
    },
    { dependencies: [viewMode] },
  );

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    const wrapper = panelWrapperRef.current;
    const content = panelContentRef.current;
    const listArea = listAreaRef.current;
    if (!wrapper || !content) return;

    gsap.killTweensOf([wrapper, content, listArea]);

    if (panelMode !== null) {
      // Smooth, subtle, modern panel open
      gsap.fromTo(wrapper, { width: 0 }, { width: 450, duration: 0.44, ease: "power4.out" });
      gsap.fromTo(
        content,
        { autoAlpha: 0, x: 18, y: 10, scale: 0.98 },
        { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: 0.38, delay: 0.07, ease: "power3.out" },
      );
      if (listArea) {
        gsap.fromTo(listArea, { autoAlpha: 0.94 }, { autoAlpha: 1, duration: 0.18, ease: "power1.out" });
      }
    } else {
      // Smooth, subtle, modern panel close
      gsap.to(content, { autoAlpha: 0, x: 12, y: 8, duration: 0.22, ease: "power2.in" });
      gsap.to(wrapper, { width: 0, duration: 0.32, ease: "power2.inOut", delay: 0.09 });
      if (listArea) {
        gsap.fromTo(listArea, { autoAlpha: 0.96 }, { autoAlpha: 1, duration: 0.18, ease: "power1.out" });
      }
    }

    return () => {
      gsap.killTweensOf([wrapper, content, listArea]);
    };
  }, [panelMode]);

  useEffect(() => {
    if (!isEditingOrCreating || !isDraftDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDraftDirty, isEditingOrCreating]);

  useEffect(() => {
    if (!isEditingOrCreating || !isDraftDirty) return;

    const onDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank") return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;

      const next = new URL(anchor.href, window.location.origin);
      if (next.origin !== window.location.origin) return;

      const currentPath = window.location.pathname + window.location.search + window.location.hash;
      const nextPath = next.pathname + next.search + next.hash;
      if (currentPath === nextPath) return;

      event.preventDefault();
      event.stopPropagation();
      pendingActionRef.current = null;
      pendingHrefRef.current = nextPath;
      setShowUnsavedConfirm(true);
    };

    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [isDraftDirty, isEditingOrCreating, pathname]);

  function runWithUnsavedGuard(action: () => void) {
    if (isEditingOrCreating && isDraftDirty) {
      pendingHrefRef.current = null;
      pendingActionRef.current = action;
      setShowUnsavedConfirm(true);
      return;
    }
    action();
  }

  function openUserPanel(mode: Exclude<PanelMode, null>, user?: DirectoryUser) {
    if (mode === "create") {
      runWithUnsavedGuard(() => {
        setDraftUser({ ...emptyDraft, id: `USR-${Math.floor(Math.random() * 9000) + 1000}` });
        setPanelUserId(null);
        setPanelMode("create");
      });
      return;
    }

    if (!user) return;

    runWithUnsavedGuard(() => {
      setPanelUserId(user.id);
      setDraftUser(user);
      setPanelMode(mode);
    });
  }

  function closePanel() {
    runWithUnsavedGuard(() => setPanelMode(null));
  }

  function handleDiscardChangesAndContinue() {
    const pendingHref = pendingHrefRef.current;
    const pendingAction = pendingActionRef.current;
    pendingHrefRef.current = null;
    pendingActionRef.current = null;
    setShowUnsavedConfirm(false);

    if (pendingHref) {
      router.push(pendingHref);
      return;
    }

    pendingAction?.();
  }

  function handleKeepEditing() {
    pendingHrefRef.current = null;
    pendingActionRef.current = null;
    setShowUnsavedConfirm(false);
  }

  function saveUser() {
    if (!draftUser.name.trim() || !draftUser.email.trim()) {
      toast.error("Please complete name and email.");
      return;
    }

    if (panelMode === "create") {
      setUsers((prev) => [draftUser, ...prev]);
      setPanelMode("detail");
      setPanelUserId(draftUser.id);
      toast.success("User created.");
      return;
    }

    if (panelMode === "edit") {
      setUsers((prev) => prev.map((user) => (user.id === draftUser.id ? draftUser : user)));
      setPanelMode("detail");
      setPanelUserId(draftUser.id);
      toast.success("User updated.");
    }
  }

  function toggleUserSelection(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllSelection() {
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredUsers.forEach((user) => next.delete(user.id));
        return next;
      });
      return;
    }

    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredUsers.forEach((user) => next.add(user.id));
      return next;
    });
  }

  function toggleBanUser(id: string) {
    setUsers((prev) =>
      prev.map((user) => {
        if (user.id !== id) return user;
        return { ...user, status: user.status === "active" ? "banned" : "active" };
      }),
    );
  }

  function bulkToggleBan() {
    if (!selectedIds.size) return;
    const ids = new Set(selectedIds);
    setUsers((prev) =>
      prev.map((user) => {
        if (!ids.has(user.id)) return user;
        return { ...user, status: user.status === "active" ? "banned" : "active" };
      }),
    );
    toast.success(`Updated ${selectedIds.size} selected account(s).`);
    setSelectedIds(new Set());
    setBulkBanDialogOpen(false);
  }

  function resetPassword(user: DirectoryUser) {
    toast.info(`Password reset link sent to ${user.email}.`);
  }

  function masquerade(user: DirectoryUser) {
    toast.success(`Masquerade session started as ${user.name}.`);
  }

  function deleteUser(id: string) {
    setUsers((prev) => prev.filter((item) => item.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (panelUserId === id) setPanelMode(null);
    setPendingDeleteUser(null);
    toast.success("User deleted.");
  }

  if (!isHydrated) {
    return (
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-2xl border border-ink/6 bg-white/70 p-6 shadow-sm sm:p-7">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(88,44,77,0.08),transparent_40%),linear-gradient(135deg,rgba(255,255,255,0.92),rgba(244,241,236,0.9))]" />
          <div className="relative h-24 animate-pulse rounded-xl bg-paper/70" />
        </div>
        <div className="h-10 animate-pulse rounded-xl bg-paper/65" />
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-16 animate-pulse rounded-xl bg-paper/60" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspaceBadge
        badgeLabel="Admin Workspace"
        title="Customers & Team"
        description="Unified user directory for customer accounts and internal team members."
        actionLabel="Create User"
        actionIcon={<Plus className="mr-2 h-4 w-4" />}
        onAction={() => openUserPanel("create")}
        className="rounded-2xl"
      />

      <FilterRow
        search={search}
        setSearch={setSearch}
        segmentFilter={segmentFilter}
        setSegmentFilter={setSegmentFilter}
        roleFilter={roleFilter}
        setRoleFilter={setRoleFilter}
        viewMode={viewMode}
        setViewMode={setViewMode}
        roleLabels={roleLabels}
      />

      <div className="flex items-start gap-5 pb-8">
        <div ref={listAreaRef} className="min-w-0 flex-1 pr-1">
          {viewMode === "list" ? (
            <div className="space-y-2" data-admin-block>
            <div className="flex items-center gap-4 rounded-xl bg-slate-50/60 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              <Checkbox
                checked={allSelected ? true : someSelected ? "indeterminate" : false}
                onCheckedChange={toggleAllSelection}
                className="h-4 w-4 border-2 data-[state=checked]:border-orchid-main data-[state=checked]:bg-orchid-main"
              />
              <div className="w-14" />
              <div className="flex-1">User</div>
              <div className="w-28">Role</div>
              <div className="w-24">Status</div>
              <div className="w-32">Last Login</div>
              <div className="w-14 text-right">Actions</div>
            </div>

            {filteredUsers.map((user) => {
              const selected = selectedIds.has(user.id);
              return (
                <RowCard
                  key={user.id}
                  isSelected={selected}
                  onClick={() => openUserPanel("detail", user)}
                  className="group items-center"
                >
                  <Checkbox
                    checked={selected}
                    onCheckedChange={() => toggleUserSelection(user.id)}
                    onClick={(event) => event.stopPropagation()}
                    className="h-4 w-4 border-2 data-[state=checked]:border-orchid-main data-[state=checked]:bg-orchid-main"
                  />

                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-white shadow-sm">
                    <Image src={user.avatar} alt={user.name} fill sizes="40px" className="object-cover" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>

                  <div className="w-28">
                    <UnifiedBadge kind="role" value={user.role}>{roleLabels[user.role]}</UnifiedBadge>
                  </div>

                  <div className="w-24">
                    <UnifiedBadge kind="status" value={user.status}>{user.status === "active" ? "Active" : "Banned"}</UnifiedBadge>
                  </div>

                  <div className="w-32 text-xs text-slate-600">{user.lastLogin}</div>

                  <div className="w-14 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(event) => event.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                          <Ellipsis className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-50">
                        <DropdownMenuItem onClick={() => openUserPanel("edit", user)}>
                          <PencilLine className="mr-2 h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => resetPassword(user)}>
                          <KeyRound className="mr-2 h-4 w-4" />
                          Reset Password
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => masquerade(user)}>
                          <LogIn className="mr-2 h-4 w-4" />
                          Masquerade
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-red-600 focus:text-red-600"
                          onClick={() => setPendingDeleteUser(user)}
                        >
                          <Ban className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </RowCard>
              );
            })}
            </div>
          ) : (
            <div
              data-admin-block
              className={cn(
                "grid gap-4",
                panelMode !== null
                  ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
                  : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
              )}
            >
            {filteredUsers.map((user) => {
              const selected = selectedIds.has(user.id);
              return (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => openUserPanel("detail", user)}
                  className={cn(
                    "group relative rounded-2xl border bg-white/75 p-5 text-left shadow-sm transition-all",
                    selected
                      ? "bg-orchid-main/7 ring-1 ring-orchid-main/25 shadow-[0_6px_18px_-12px_rgba(88,44,77,0.26)]"
                      : "border-ink/8 hover:border-ink/15 hover:shadow-md",
                  )}
                >
                  <div className="mb-4 flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-12 overflow-hidden rounded-full border border-white shadow-sm">
                        <Image src={user.avatar} alt={user.name} fill sizes="48px" className="object-cover" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-ink">{user.name}</p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </div>
                    </div>
                    <Checkbox
                      checked={selected}
                      onCheckedChange={() => toggleUserSelection(user.id)}
                      onClick={(event) => event.stopPropagation()}
                      className="h-4 w-4 border-2 data-[state=checked]:border-orchid-main data-[state=checked]:bg-orchid-main"
                    />
                  </div>

                  <div className="space-y-2 text-sm text-slate-600">
                      <div className="flex items-center justify-between">
                        <span>Role</span>
                        <UnifiedBadge kind="role" value={user.role}>{roleLabels[user.role]}</UnifiedBadge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Status</span>
                        <UnifiedBadge kind="status" value={user.status}>{user.status === "active" ? "Active" : "Banned"}</UnifiedBadge>
                      </div>
                    <div className="pt-1 text-xs text-slate-500">Last login: {user.lastLogin}</div>
                  </div>
                </button>
              );
            })}
            </div>
          )}
        </div>

        <div
          ref={panelWrapperRef}
          className="sticky top-24 h-[calc(100vh-110px)] w-0 shrink-0 self-start overflow-hidden pb-6"
        >
          <div ref={panelContentRef} className="h-full w-112.5 opacity-0">
            <Card className="flex h-full flex-col border-ink/6 bg-white/95 shadow-lg">
              <div className="flex items-start justify-between gap-4 border-b border-ink/6 px-6 py-5">
                <div>
                  <CardTitle className="text-[22px] leading-tight tracking-tight text-ink sm:text-2xl">
                    {panelMode === "detail" && "User Detail"}
                    {panelMode === "create" && "Create User"}
                    {panelMode === "edit" && "Edit User"}
                  </CardTitle>
                  <CardDescription className="mt-1 text-sm text-ink-light/80">
                    {panelMode === "detail" && "Inspect payment history, IoT ownership and activity"}
                    {panelMode === "create" && "Provision a new account record"}
                    {panelMode === "edit" && `Editing: ${selectedUser?.name ?? ""}`}
                  </CardDescription>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl" onClick={closePanel}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <CardContent className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
                {(panelMode === "detail" || panelMode === "edit" || panelMode === "create") && (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="relative h-14 w-14 overflow-hidden rounded-full border border-white shadow-sm">
                        <Image src={draftUser.avatar} alt={draftUser.name || "User"} fill sizes="56px" className="object-cover" />
                      </div>
                      <div>
                        <p className="text-base font-semibold text-ink">{draftUser.name || "New User"}</p>
                        <p className="text-xs text-slate-500">{draftUser.id || "ID generated on save"}</p>
                      </div>
                    </div>

                    {panelMode === "detail" ? (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-ink/6 bg-paper/60 p-4 text-sm">
                          <p><strong>Email:</strong> {selectedUser?.email}</p>
                          <p className="mt-2"><strong>Role:</strong> {selectedUser ? roleLabels[selectedUser.role] : "-"}</p>
                          <p className="mt-2"><strong>Status:</strong> {selectedUser?.status}</p>
                          <p className="mt-2"><strong>Last login:</strong> {selectedUser?.lastLogin}</p>
                        </div>

                        <div className="rounded-2xl border border-ink/6 bg-white p-4">
                          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                            <ReceiptText className="h-3.5 w-3.5" />
                            Payment History
                          </p>
                          <div className="space-y-2">
                            {(selectedUser?.paymentHistory ?? []).map((payment) => (
                              <div key={payment.id} className="flex items-center justify-between rounded-lg bg-paper/60 px-3 py-2">
                                <div>
                                  <p className="text-sm font-medium text-ink">{payment.amount}</p>
                                  <p className="text-xs text-slate-500">{payment.method} · {payment.date}</p>
                                </div>
                                <UnifiedBadge kind="status" value={payment.status}>{payment.status}</UnifiedBadge>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-ink/6 bg-white p-4">
                          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                            <Smartphone className="h-3.5 w-3.5" />
                            Owned IoT
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {(selectedUser?.iotDevices ?? []).map((device) => (
                              <UnifiedBadge key={device} kind="sku" value={device}>{device}</UnifiedBadge>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-ink/6 bg-white p-4">
                          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                            <Clock3 className="h-3.5 w-3.5" />
                            Activity Log
                          </p>
                          <div className="space-y-2">
                            {(selectedUser?.activityLog ?? []).map((item) => (
                              <div key={item.id} className="rounded-lg bg-paper/60 px-3 py-2">
                                <p className="text-sm text-ink">{item.action}</p>
                                <p className="text-xs text-slate-500">{item.time}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="u-name">Name</Label>
                          <Input id="u-name" value={draftUser.name} onChange={(event) => setDraftUser((d) => ({ ...d, name: event.target.value }))} className="h-10 rounded-xl border-ink/8 bg-white" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="u-email">Email</Label>
                          <Input id="u-email" value={draftUser.email} onChange={(event) => setDraftUser((d) => ({ ...d, email: event.target.value }))} className="h-10 rounded-xl border-ink/8 bg-white" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-2">
                            <Label>Role</Label>
                            <Select value={draftUser.role} onValueChange={(value) => setDraftUser((d) => ({ ...d, role: value as UserRole }))}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {Object.entries(roleLabels).map(([key, label]) => (
                                  <SelectItem key={key} value={key}>{label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Status</Label>
                            <Select value={draftUser.status} onValueChange={(value) => setDraftUser((d) => ({ ...d, status: value as UserStatus }))}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="banned">Banned</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>

              {panelMode === "detail" && selectedUser && (
                <div className="border-t border-ink/6 px-6 py-4">
                  <div className="grid gap-2">
                    <Button className="rounded-xl bg-orchid-main text-white hover:bg-orchid-deep" onClick={() => openUserPanel("edit", selectedUser)}>
                      Edit User
                    </Button>
                    <Button variant="outline" className="rounded-xl" onClick={() => resetPassword(selectedUser)}>
                      Reset Password
                    </Button>
                    <Button variant="outline" className="rounded-xl" onClick={() => masquerade(selectedUser)}>
                      Masquerade
                    </Button>
                    <Button
                      variant="outline"
                      className={cn(
                        "rounded-xl",
                        selectedUser.status === "active" ? "text-red-600 hover:border-red-300 hover:bg-red-50" : "text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50",
                      )}
                      onClick={() => toggleBanUser(selectedUser.id)}
                    >
                      {selectedUser.status === "active" ? (
                        <><Ban className="mr-2 h-4 w-4" />Ban account</>
                      ) : (
                        <><Unlock className="mr-2 h-4 w-4" />Unban account</>
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {(panelMode === "edit" || panelMode === "create") && (
                <div className="border-t border-ink/6 px-6 py-4">
                  <div className="flex gap-3">
                    <Button variant="outline" className="flex-1 rounded-xl" onClick={closePanel}>
                      Cancel
                    </Button>
                    <Button
                      className="flex-1 rounded-xl bg-orchid-main text-white hover:bg-orchid-deep"
                      onClick={saveUser}
                      disabled={!isDraftDirty}
                    >
                      Save changes
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>

      <BulkActionBar
        selectedCount={selectedIds.size}
        onClearSelection={() => setSelectedIds(new Set())}
        onBulkEdit={() => {
          if (selectedUsers.length !== 1) {
            toast.info("Select exactly one user to edit.");
            return;
          }
          openUserPanel("edit", selectedUsers[0]);
        }}
        onBulkDelete={() => setBulkBanDialogOpen(true)}
        showStatusChange={false}
        editLabel="Edit User"
        deleteLabel="Ban / Unban"
      />

      <UnsavedChangesDialog
        isOpen={showUnsavedConfirm}
        onClose={handleKeepEditing}
        onConfirm={handleDiscardChangesAndContinue}
        description="You have unfinished edits in this record. If you continue, your current changes will be lost."
      />

      <AlertDialog open={bulkBanDialogOpen} onOpenChange={setBulkBanDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apply account security action?</AlertDialogTitle>
            <AlertDialogDescription>
              This will toggle ban and unban state for {selectedIds.size} selected account{selectedIds.size > 1 ? "s" : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={bulkToggleBan}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(pendingDeleteUser)} onOpenChange={(open) => !open && setPendingDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user account?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{pendingDeleteUser?.name ?? "the selected user"}</strong>.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => pendingDeleteUser && deleteUser(pendingDeleteUser.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
