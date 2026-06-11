"use server";

import { fetchClient } from "@/lib/api-client";

export async function getRoles() {
  const res = await fetchClient<{ statusCode: number; data: any[] }>(
    "/rbac/roles",
  );
  return res?.data || [];
}

export async function getPermissions() {
  const res = await fetchClient<{ statusCode: number; data: any[] }>(
    "/rbac/permissions",
  );
  return res?.data || [];
}

export async function getRoleDetails(id: number) {
  const res = await fetchClient<{ statusCode: number; data: any }>(
    `/rbac/roles/${id}`,
  );
  return res?.data;
}
