"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { WorkspaceBadge } from "@/components/shared/workspace-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LayoutGroup, motion } from "framer-motion";
import {
  ShieldAlert,
  ShieldCheck,
  GripVertical,
  Search,
  Edit2,
  Plus,
  Trash2,
  Loader2,
  MoreVertical,
  AlertTriangle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  createRoleAction,
  updateRoleAction,
  deleteRoleAction,
  assignPermissionsAction,
} from "@/server/actions/rbac-actions";
import {
  getRoles,
  getPermissions,
  getRoleDetails,
} from "@/server/queries/rbac-queries";

type Role = {
  id: number;
  name: string;
  description: string;
  permissions?: any[];
};
type Permission = { id: number; slug: string; description: string };

export function AdminRolesPermissionsScreen() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [rolePermissions, setRolePermissions] = useState<
    Record<number, number[]>
  >({});
  const [searchAvail, setSearchAvail] = useState("");
  const [searchAssign, setSearchAssign] = useState("");
  const [draggedPermId, setDraggedPermId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [roleForm, setRoleForm] = useState({ name: "", description: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState<number | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (selectedRoleId) {
      getRoleDetails(selectedRoleId)
        .then((details) => {
          if (details?.permissions && Array.isArray(details.permissions)) {
            setRolePermissions((prev) => ({
              ...prev,
              [selectedRoleId]: details.permissions.map((p: any) =>
                typeof p === "object" ? p.id : p,
              ),
            }));
          }
        })
        .catch(console.error);
    }
  }, [selectedRoleId]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [fetchedRoles, fetchedPerms] = await Promise.all([
        getRoles(),
        getPermissions(),
      ]);
      setRoles(fetchedRoles || []);
      setPermissions(fetchedPerms || []);
      const pMap: Record<number, number[]> = {};
      (fetchedRoles || []).forEach((r: Role) => {
        if (r.permissions && Array.isArray(r.permissions)) {
          pMap[r.id] = r.permissions.map((p: any) =>
            typeof p === "object" ? p.id : p,
          );
        } else {
          pMap[r.id] = [];
        }
      });
      setRolePermissions(pMap);
      if (fetchedRoles?.length > 0 && !selectedRoleId) {
        setSelectedRoleId(fetchedRoles[0].id);
      }
    } catch (error) {
      toast.error("Failed to load RBAC configurations");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSavePermissions = async () => {
    if (!selectedRoleId) return;
    setIsSaving(true);
    try {
      const permsToAssign = rolePermissions[selectedRoleId] || [];
      await assignPermissionsAction({
        roleId: selectedRoleId,
        permissionIds: permsToAssign,
      });
      toast.success("Permissions updated successfully!");
      // reload lightly
      const [fetchedRoles] = await Promise.all([getRoles()]);
      setRoles(fetchedRoles || []);
    } catch (error) {
      toast.error("Failed to save permissions.");
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenRoleModal = (role?: Role) => {
    if (role) {
      setEditingRole(role);
      setRoleForm({ name: role.name, description: role.description || "" });
    } else {
      setEditingRole(null);
      setRoleForm({ name: "", description: "" });
    }
    setIsRoleModalOpen(true);
  };

  const handleSubmitRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.name.trim()) return toast.warning("Role name is required");
    setIsSubmitting(true);
    try {
      if (editingRole) {
        await updateRoleAction(editingRole.id, roleForm);
        toast.success("Role updated successfully!");
      } else {
        const newRole = await createRoleAction(roleForm);
        if (newRole && newRole.id) {
          setRolePermissions((prev) => ({ ...prev, [newRole.id]: [] }));
          setSelectedRoleId(newRole.id);
        }
        toast.success("Role created successfully!");
      }
      await loadData();
      setIsRoleModalOpen(false);
    } catch (error) {
      toast.error(
        editingRole ? "Failed to update role" : "Failed to create role",
      );
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteRole = async () => {
    if (!roleToDelete) return;
    setIsSubmitting(true);
    try {
      await deleteRoleAction(roleToDelete);
      toast.success("Role deleted successfully!");
      const newRoles = roles.filter((r) => r.id !== roleToDelete);
      setRoles(newRoles);
      if (selectedRoleId === roleToDelete) {
        setSelectedRoleId(newRoles.length > 0 ? newRoles[0].id : null);
      }
      setIsDeleteModalOpen(false);
      setRoleToDelete(null);
    } catch (error) {
      toast.error("Failed to delete role");
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedRole = roles.find((r) => r.id === selectedRoleId);
  const assignedPermIds = selectedRoleId
    ? rolePermissions[selectedRoleId] || []
    : [];

  const assignedPerms = permissions
    .filter((p) => assignedPermIds.includes(p.id))
    .filter(
      (p) =>
        (p.slug || "").toLowerCase().includes(searchAssign.toLowerCase()) ||
        (p.description || "")
          .toLowerCase()
          .includes(searchAssign.toLowerCase()),
    );
  const availablePerms = permissions
    .filter((p) => !assignedPermIds.includes(p.id))
    .filter(
      (p) =>
        (p.slug || "").toLowerCase().includes(searchAvail.toLowerCase()) ||
        (p.description || "").toLowerCase().includes(searchAvail.toLowerCase()),
    );

  // Groups permission slugs like "cart.create" into -> prefix: "Cart", action: "Create"
  const processGroups = (perms: Permission[]) => {
    const groups: Record<string, Permission[]> = {};
    for (const p of perms) {
      const parts = p.slug.split(".");
      const prefix = parts.length > 1 ? parts[0] : "general";
      const capitalizedPrefix =
        prefix.charAt(0).toUpperCase() + prefix.slice(1);
      if (!groups[capitalizedPrefix]) groups[capitalizedPrefix] = [];
      groups[capitalizedPrefix].push(p);
    }
    return Object.keys(groups)
      .sort()
      .map((key) => ({
        name: key,
        items: groups[key],
      }));
  };

  const assignedGroups = processGroups(assignedPerms);
  const availableGroups = processGroups(availablePerms);

  const handleDragStart = (e: any, permId: number) => {
    setDraggedPermId(permId);
    e.dataTransfer.setData("permId", permId.toString());
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDropToAssigned = (e: any) => {
    e.preventDefault();
    if (!draggedPermId || !selectedRoleId) return;
    if (!assignedPermIds.includes(draggedPermId)) {
      setRolePermissions((prev) => ({
        ...prev,
        [selectedRoleId]: [...(prev[selectedRoleId] || []), draggedPermId],
      }));
    }
    setDraggedPermId(null);
  };

  const handleDropToAvailable = (e: any) => {
    e.preventDefault();
    if (!draggedPermId || !selectedRoleId) return;
    if (assignedPermIds.includes(draggedPermId)) {
      setRolePermissions((prev) => ({
        ...prev,
        [selectedRoleId]: prev[selectedRoleId].filter(
          (id) => id !== draggedPermId,
        ),
      }));
    }
    setDraggedPermId(null);
  };

  const allowDrop = (e: any) => {
    e.preventDefault();
  };

  if (isLoading) {
    return (
      <div className="flex h-150 w-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-orchid-main" />
          <p className="text-sm text-slate-500">
            Loading RBAC data from server...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspaceBadge
        badgeLabel="Admin Workspace"
        title="Roles & Permissions"
        description="Manage system access policies via API with a user-friendly drag-and-drop matrix."
        className="rounded-2xl"
      />

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* ROLES PANEL */}
        <Card className="h-fit border-ink/6 bg-white/75 shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">System Roles</CardTitle>
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => handleOpenRoleModal()}
                className="hover:text-orchid-600 h-8 w-8 rounded-full text-orchid-main hover:bg-orchid-main/10"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <CardDescription className="text-xs">
              Select a role to configure
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {roles.map((role) => (
              <div
                key={role.id}
                className={cn(
                  "relative flex w-full items-start overflow-hidden rounded-xl border pr-1 transition-all",
                  selectedRoleId === role.id
                    ? "border-orchid-main/50 bg-orchid-main/10 shadow-sm"
                    : "border-ink/6 bg-paper/60 hover:border-ink/15 hover:bg-white",
                )}
              >
                {selectedRoleId === role.id && (
                  <motion.div
                    layoutId="activeRoleIndicator"
                    className="absolute top-0 bottom-0 left-0 w-1 bg-orchid-main"
                  />
                )}

                <button
                  onClick={() => setSelectedRoleId(role.id)}
                  className="flex-1 px-3 py-3 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={cn(
                        "truncate pr-3 text-sm font-bold",
                        selectedRoleId === role.id
                          ? "text-orchid-main"
                          : "text-ink",
                      )}
                    >
                      {role.name}
                    </p>
                    <ShieldCheck
                      className={cn(
                        "h-4 w-4 shrink-0",
                        selectedRoleId === role.id
                          ? "text-orchid-main"
                          : "text-slate-400",
                      )}
                    />
                  </div>
                  <p className="mt-1 line-clamp-2 pr-2 text-xs text-slate-500">
                    {role.description || "No description set"}
                  </p>
                </button>

                <div className="pt-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="h-8 w-8 text-slate-400 hover:bg-slate-200/50 hover:text-ink"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="w-36 rounded-xl"
                    >
                      <DropdownMenuItem
                        onClick={() => handleOpenRoleModal(role)}
                        className="cursor-pointer"
                      >
                        <Edit2 className="mr-2 h-4 w-4 text-blue-600" />{" "}
                        <span className="font-medium text-ink/80">
                          Edit Role
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setRoleToDelete(role.id);
                          setIsDeleteModalOpen(true);
                        }}
                        className="cursor-pointer text-red-600 focus:bg-red-50 focus:text-red-700"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />{" "}
                        <span className="font-medium">Delete</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
            {roles.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-slate-500 italic">
                <p>No roles found.</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenRoleModal()}
                >
                  Create one
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* PERMISSIONS PANEL */}
        <div className="flex flex-col gap-4">
          <div className="mb-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-ink">
                Configuring:{" "}
                <span className="text-orchid-main">
                  {selectedRole?.name || "None"}
                </span>
              </h3>
              <p className="text-sm text-slate-500">
                Drag individual permissions across lists to assign or remove.
              </p>
            </div>
            <Button
              variant="default"
              className="h-9 rounded-full bg-ink text-white shadow-sm hover:bg-ink/90"
              onClick={handleSavePermissions}
              disabled={!selectedRoleId || isSaving}
            >
              {isSaving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Save Changes
            </Button>
          </div>

          <div className="grid min-h-125 grid-cols-1 gap-6 md:grid-cols-2">
            {/* AVAILABLE PERMISSIONS */}
            <Card
              className={cn(
                "flex flex-col border-ink/6 shadow-sm transition-colors",
                draggedPermId && assignedPermIds.includes(draggedPermId)
                  ? "border-2 border-dashed border-slate-300 bg-slate-50/80"
                  : "bg-white/75",
                !selectedRoleId && "pointer-events-none opacity-50",
              )}
              onDragOver={allowDrop}
              onDrop={handleDropToAvailable}
            >
              <CardHeader className="border-b border-ink/5 pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldAlert className="h-5 w-5 text-slate-500" />
                  Available
                  <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                    {availablePerms.length}
                  </span>
                </CardTitle>
                <div className="relative mt-2">
                  <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search available..."
                    className="h-9 bg-white pl-9 text-sm"
                    value={searchAvail}
                    onChange={(e) => setSearchAvail(e.target.value)}
                  />
                </div>
              </CardHeader>
              <CardContent className="max-h-150 flex-1 overflow-y-auto p-4">
                <LayoutGroup>
                  <motion.div className="min-h-32" layout>
                    {availableGroups.length === 0 ? (
                      <div className="flex h-32 items-center justify-center text-sm text-slate-400 italic">
                        No permissions found.
                      </div>
                    ) : (
                      availableGroups.map((group) => (
                        <div key={group.name} className="mb-6 last:mb-0">
                          <div className="mb-3 flex items-center gap-2">
                            <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                              {group.name}
                            </span>
                            <div className="h-px flex-1 bg-slate-100" />
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {group.items.map((perm) => {
                              const actionLabel =
                                perm.slug.split(".").slice(1).join(" ") ||
                                perm.slug;
                              return (
                                <motion.div
                                  key={perm.id}
                                  layout
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.9 }}
                                  draggable
                                  onDragStart={(e: any) =>
                                    handleDragStart(e, perm.id)
                                  }
                                  onDragEnd={() => setDraggedPermId(null)}
                                  className="group flex cursor-grab items-center gap-2 rounded-xl border border-ink/10 bg-white p-2.5 transition-all hover:border-slate-400 hover:shadow-md active:cursor-grabbing"
                                >
                                  <GripVertical className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-slate-500" />
                                  <div className="min-w-0 flex-1">
                                    <p
                                      className="truncate text-xs font-semibold text-ink capitalize"
                                      title={actionLabel}
                                    >
                                      {actionLabel}
                                    </p>
                                    <p
                                      className="truncate text-[10px] text-slate-400"
                                      title={perm.description}
                                    >
                                      {perm.description}
                                    </p>
                                  </div>
                                </motion.div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </motion.div>
                </LayoutGroup>
              </CardContent>
            </Card>

            {/* ASSIGNED PERMISSIONS */}
            <Card
              className={cn(
                "flex flex-col border-ink/6 shadow-sm transition-colors",
                draggedPermId && !assignedPermIds.includes(draggedPermId)
                  ? "border-2 border-dashed border-orchid-main/30 bg-orchid-main/5"
                  : "bg-white/75",
                !selectedRoleId && "pointer-events-none opacity-50",
              )}
              onDragOver={allowDrop}
              onDrop={handleDropToAssigned}
            >
              <CardHeader className="border-b border-ink/5 pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-5 w-5 text-orchid-main" />
                  Assigned
                  <span className="ml-auto rounded-full bg-orchid-main/10 px-2 py-0.5 font-mono text-xs text-orchid-main">
                    {assignedPerms.length}
                  </span>
                </CardTitle>
                <div className="relative mt-2">
                  <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search assigned..."
                    className="h-9 bg-white pl-9 text-sm"
                    value={searchAssign}
                    onChange={(e) => setSearchAssign(e.target.value)}
                  />
                </div>
              </CardHeader>
              <CardContent className="max-h-150 flex-1 overflow-y-auto p-4">
                <LayoutGroup>
                  <motion.div className="min-h-32" layout>
                    {assignedGroups.length === 0 ? (
                      <div className="flex h-32 items-center justify-center text-sm text-slate-400 italic">
                        Drag items here to assign
                      </div>
                    ) : (
                      assignedGroups.map((group) => (
                        <div key={group.name} className="mb-6 last:mb-0">
                          <div className="mb-3 flex items-center gap-2">
                            <span className="text-xs font-bold tracking-wider text-orchid-main/60 uppercase">
                              {group.name}
                            </span>
                            <div className="h-px flex-1 bg-orchid-main/10" />
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {group.items.map((perm) => {
                              const actionLabel =
                                perm.slug.split(".").slice(1).join(" ") ||
                                perm.slug;
                              return (
                                <motion.div
                                  key={perm.id}
                                  layout
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.9 }}
                                  draggable
                                  onDragStart={(e: any) =>
                                    handleDragStart(e, perm.id)
                                  }
                                  onDragEnd={() => setDraggedPermId(null)}
                                  className="group flex cursor-grab items-center gap-2 rounded-xl border border-orchid-main/20 bg-orchid-main/5 p-2.5 transition-all hover:border-orchid-main/50 hover:shadow-md active:cursor-grabbing"
                                >
                                  <GripVertical className="h-4 w-4 shrink-0 text-orchid-main/40 transition-colors group-hover:text-orchid-main/70" />
                                  <div className="min-w-0 flex-1">
                                    <p
                                      className="text-orchid-700 truncate text-xs font-semibold capitalize"
                                      title={actionLabel}
                                    >
                                      {actionLabel}
                                    </p>
                                    <p
                                      className="text-orchid-800/60 truncate text-[10px]"
                                      title={perm.description}
                                    >
                                      {perm.description}
                                    </p>
                                  </div>
                                </motion.div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </motion.div>
                </LayoutGroup>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* CREATE / EDIT ROLE MODAL */}
      <Dialog open={isRoleModalOpen} onOpenChange={setIsRoleModalOpen}>
        <DialogContent className="overflow-hidden rounded-2xl border-ink/4 bg-paper/98 p-0 backdrop-blur-xl outline-none sm:max-w-md">
          <div className="p-6">
            <DialogHeader className="mb-4">
              <DialogTitle className="flex items-center gap-2 font-serif text-lg font-bold text-ink">
                {editingRole ? (
                  <Edit2 className="h-5 w-5 text-blue-500" />
                ) : (
                  <Plus className="h-5 w-5 text-orchid-main" />
                )}
                {editingRole ? "Edit System Role" : "Create System Role"}
              </DialogTitle>
              <DialogDescription className="text-sm text-ink-light/60">
                {editingRole
                  ? "Change the configuration of this system role."
                  : "Add a new role to the RBAC system."}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmitRole} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-ink-light/70">
                  Role Name
                </label>
                <Input
                  placeholder="e.g., CONTENT_CREATOR"
                  value={roleForm.name}
                  onChange={(e) =>
                    setRoleForm((prev) => ({
                      ...prev,
                      name: e.target.value.toUpperCase(),
                    }))
                  }
                  className="bg-white"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-ink-light/70">
                  Description
                </label>
                <Textarea
                  placeholder="Describe what this role can do..."
                  value={roleForm.description}
                  onChange={(e) =>
                    setRoleForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  className="resize-none bg-white"
                  rows={3}
                />
              </div>
              <div className="mt-6 flex items-center justify-end gap-3 border-t border-ink/5 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsRoleModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-w-30 rounded-xl bg-ink text-white hover:bg-ink/90"
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  {editingRole ? "Save Changes" : "Create Role"}
                </Button>
              </div>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      {/* DELETE CONFIRMATION MODAL */}
      <AlertDialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <AlertDialogContent className="overflow-hidden rounded-2xl border-ink/4 bg-paper/98 p-0 backdrop-blur-xl outline-none sm:max-w-md">
          <div className="p-6">
            <AlertDialogHeader className="mb-4">
              <AlertDialogTitle className="flex items-center gap-2 font-serif text-lg font-bold text-red-600">
                <ShieldAlert className="h-5 w-5" /> Delete Role
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm text-ink-light/70">
                This will permanently delete the{" "}
                <strong>
                  {roles.find((r) => r.id === roleToDelete)?.name}
                </strong>{" "}
                role from the system. Users holding this role will lose their
                associated capabilities aggressively.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200/50 bg-amber-50 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p className="text-xs leading-relaxed text-amber-700">
                This action cannot be undone. You may need to manually reassign
                users to other fallback roles.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-ink/5 pt-2">
              <AlertDialogCancel
                disabled={isSubmitting}
                className="mt-0 rounded-xl"
              >
                Cancel
              </AlertDialogCancel>
              <Button
                onClick={confirmDeleteRole}
                disabled={isSubmitting}
                className="rounded-xl bg-red-600 text-white hover:bg-red-700"
              >
                {isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Confirm Delete
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
