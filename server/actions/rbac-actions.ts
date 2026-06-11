"use server";

import { fetchClient } from "@/lib/api-client";

export async function createRoleAction(data: { name: string; description: string }) {
  const res = await fetchClient<{ statusCode: number; data: any }>("/rbac/roles", {
    method: "POST",
    body: JSON.stringify(data),
  });
  return res?.data || res;
}

export async function updateRoleAction(id: number, data: { name?: string; description?: string }) {
  const res = await fetchClient<{ statusCode: number; data: any }>(`/rbac/roles/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  return res?.data || res;
}

export async function deleteRoleAction(id: number) {
  const res = await fetchClient<{ statusCode: number; data: any }>(`/rbac/roles/${id}`, {
    method: "DELETE",
  });
  return res?.data || res;
}

export async function assignPermissionsAction(data: { roleId: number; permissionIds: number[] }) {
  try {
    const res = await fetchClient<any>("/rbac/permissions", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return res;
  } catch (err) {
    throw err;
  }
}
