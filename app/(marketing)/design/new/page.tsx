import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { connection } from "next/server";

export default async function StartOriginalDesign() {
  await connection();
  redirect(`/design/new/${randomUUID()}`);
}
