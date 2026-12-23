import "server-only";
import type { z } from "zod";
import {
  permitsTechnicalAction, readTechnicalExport, readTechnicalJob, technicalExportRequestSchema,
  technicalJobBindingSchema, technicalSubmitSchema, type TechnicalAction, type TechnicalScope,
} from "../lib/design-geometry/technical-workbench";

type JobBinding = z.infer<typeof technicalJobBindingSchema>;
type Submit = z.infer<typeof technicalSubmitSchema>;
type Export = z.infer<typeof technicalExportRequestSchema>;
type ProviderContext = { principalId: string; signal: AbortSignal };
type Access<A extends TechnicalAction> = {
  authorize: (context: ProviderContext, scope: TechnicalScope, action: A) => Promise<unknown>;
};

// A deployed B09 adapter has to persist idempotency by assignment and operation,
// enforce provider quotas, and publish immutable assets before returning a derived receipt.
type BlenderAdapter = Access<Exclude<TechnicalAction, "export">> & {
  submit: (request: Submit, context: ProviderContext) => Promise<unknown>;
  poll: (request: JobBinding, context: ProviderContext) => Promise<unknown>;
  cancel: (request: JobBinding, context: ProviderContext) => Promise<unknown>;
};
// B10 owns current assignment, assessment, release purpose and source authorization.
type ExportAdapter = Access<"export"> & {
  issue: (request: Export, context: ProviderContext) => Promise<unknown>;
};
type Outcome<T> = { status: "available"; receipt: T } | { status: "unavailable" | "denied" | "invalid" | "failed" };

function guarded<I extends { scope: TechnicalScope }, O, A extends TechnicalAction>({
  input, adapter, action, perform, read,
}: {
  input: z.ZodType<I>;
  adapter?: Access<A>;
  action: (request: I) => A;
  perform: (request: I, context: ProviderContext) => Promise<unknown> | undefined;
  read: (response: unknown, request: I) => O | undefined;
}) {
  return async (principalId: string | undefined, request: unknown): Promise<Outcome<O>> => {
    if (!adapter) return { status: "unavailable" };
    if (!principalId) return { status: "denied" };
    const valid = input.safeParse(request).data;
    if (!valid) return { status: "invalid" };
    try {
      const requestedAction = action(valid);
      const context = { principalId, signal: AbortSignal.timeout(8_000) };
      const assignment = await adapter.authorize(context, valid.scope, requestedAction);
      if (!permitsTechnicalAction(assignment, principalId, valid.scope, requestedAction, Date.now())) return { status: "denied" };
      const response = await perform(valid, context);
      const receipt = read(response, valid);
      return receipt ? { status: "available", receipt } : { status: "failed" };
    } catch {
      return { status: "failed" };
    }
  };
}

export function createTechnicalWorkbench(blender?: BlenderAdapter, exports?: ExportAdapter) {
  return {
    submit: guarded({ input: technicalSubmitSchema, adapter: blender, action: (request) => request.operation.kind,
      perform: (request, context) => blender?.submit(request, context), read: readTechnicalJob }),
    poll: guarded({ input: technicalJobBindingSchema, adapter: blender, action: () => "poll",
      perform: (request, context) => blender?.poll(request, context), read: readTechnicalJob }),
    cancel: guarded({ input: technicalJobBindingSchema, adapter: blender, action: () => "cancel",
      perform: (request, context) => blender?.cancel(request, context), read: readTechnicalJob }),
    export: guarded({ input: technicalExportRequestSchema, adapter: exports, action: () => "export",
      perform: (request, context) => exports?.issue(request, context), read: readTechnicalExport }),
  };
}

export const studioTechnicalWorkbench = createTechnicalWorkbench();
