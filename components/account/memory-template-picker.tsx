"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { accountTextButton } from "@/components/account/account-form";
import { memoryTemplate, memoryTemplateList, type MemoryTemplate } from "@/lib/memory-templates";

const endpoint = "/api/account/memory/templates";
const availability = z.discriminatedUnion("available", [
  z.object({ available: z.literal(false) }),
  z.object({ available: z.literal(true), options: memoryTemplateList }),
]);
type Options = z.infer<typeof availability> | "error";

export function MemoryTemplatePicker({ cardId, initial }: { cardId: string; initial: MemoryTemplate | null }) {
  const [options, setOptions] = useState<Options>();
  const [current, setCurrent] = useState(initial);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async (result) => {
      if (!result.ok) throw new Error();
      setOptions(availability.parse(await result.json()));
    }).catch(() => { if (!controller.signal.aborted) setOptions("error"); });
    return () => controller.abort();
  }, []);

  async function apply(templateId: string | null) {
    if (pending || (current?.id ?? null) === templateId) return;
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await fetch(endpoint, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId, templateId }), cache: "no-store",
      });
      if (!result.ok) throw new Error();
      setCurrent(z.object({ template: memoryTemplate.nullable() }).parse(await result.json()).template);
      setFeedback({ error: false, text: "Template saved." });
    } catch {
      setFeedback({ error: true, text: "The change could not be confirmed. Reopen the card to check its current template." });
    } finally {
      setPending(false);
    }
  }

  if (options !== "error" && options?.available === false) return null;
  return <section className="mt-6 border-t border-current/15 pt-5" aria-busy={pending || !options}>
    <h3 className="font-semibold">Card template</h3>
    {current && <p className="mt-2 rounded-lg border border-current/15 p-3 text-sm"
      style={{ backgroundColor: current.theme.backgroundColor, color: current.theme.textColor }}>Current template · {current.name}</p>}
    {!options ? <p role="status" className="mt-2 text-sm">Loading templates…</p> : options === "error"
      ? <p role="status" className="mt-2 text-sm">Templates could not be loaded. Reopen this card to try again.</p>
      : <ul className="mt-3 flex flex-wrap gap-2">
          {[{ id: null, name: "Default" }, ...options.options].map((item) => {
            const active = (current?.id ?? null) === item.id;
            return <li key={item.id ?? "default"}>
              <button type="button" aria-pressed={active} disabled={active || pending}
                className={accountTextButton} onClick={() => void apply(item.id)}>{item.name}</button>
            </li>;
          })}
        </ul>}
    {feedback && <p role={feedback.error ? "alert" : "status"} className="mt-2 text-sm">{feedback.text}</p>}
  </section>;
}
