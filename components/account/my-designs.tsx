"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DesignPool } from "./design-pool/design-pool";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Ellipsis,
  Gem,
  Layers,
  MoveHorizontal,
  PencilLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  OperationalDialog,
  StandardConfirmation,
} from "@/components/ui/folio-dialogs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StorefrontLink } from "@/components/ui/storefront-link";
import {
  sameStudioOwner,
  useStudioOwner,
  type StudioOwner,
} from "@/components/shop/designer/use-studio-owner";
import { withCurrentAccountSession } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import {
  canDuplicateDeviceDesign,
  canManageDeviceDesign,
  deleteDeviceDesign,
  designInScope,
  duplicateDeviceDesign,
  readDeviceDesignLibrary,
  renameDeviceDesign,
} from "@/lib/catalog/design-library";
import {
  originalDesignDisplayTitle,
  originalDesignTitleLimit,
} from "@/lib/catalog/original-design-draft";
import {
  originalMaterialLabel,
  selectedOriginalEngravings,
} from "@/lib/catalog/original-shape-session";
import { originalShapeModelPath } from "@/lib/catalog/shape-generation";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { publicRingPackageNames } from "@/lib/catalog/public-catalog";
import {
  describeCartDesign,
  designCatalogUrl,
  type DesignPreviewDescriptor,
} from "@/lib/catalog/design-thumbnail";
import { Tabs } from "radix-ui";
import { initialRingId } from "@/lib/catalog/studio-draft";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { customDossierReadiness } from "@/lib/catalog/custom-dossier";
import {
  type designStatuses,
  designStatus,
  matchProgress,
  effectiveProgress,
  type DesignProgress,
} from "@/lib/catalog/design-progress";
import { PriceAmount } from "@/components/ui/price-amount";
import { DesignNextStep } from "./design-next-step";
import { useDesignProgress } from "./use-design-progress";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { MyDesignsSkeleton } from "./my-designs-loading";
import styles from "./my-designs.module.css";

const href = "/account/designs";
type Draft = {
  source: ReturnType<typeof readDeviceDesignLibrary>[number];
  presentation: { status: (typeof designStatuses)[number]; action: string };
  detail: string;
  progress?: DesignProgress;
  commerce?: Pick<
    ReturnType<typeof useDesignProgress>,
    "apply" | "state" | "refresh"
  >;
  id: string;
  title: string;
  origin: "From idea" | "From preset";
  designType: "Custom";
  updatedAt: number;
  preview?: DesignPreviewDescriptor;
  privateShape?: { key: string; modelUrl: string; metalColor: string };
  referencePreview?: boolean;
  brief?: string;
  references?: { label: string; design: DesignPreviewDescriptor }[];
  href: string;
  details: { label: string; value: string }[];
};
const newestFirst = (a: Draft, b: Draft) =>
  b.updatedAt - a.updatedAt || a.id.localeCompare(b.id);
const customComplete = {
  presentation: { status: "Design complete", action: "Review in Studio" },
  detail:
    "Your design is complete. You can still make changes in Studio. We need to verify this version before you can request a quote.",
} as const;

function readDesigns(storage: Storage, owner: string): Draft[] {
  return readDeviceDesignLibrary(storage, owner)
    .filter(
      (source) =>
        source.businessType === "Custom" &&
        designInScope(source.lifecycle, "in-progress"),
    )
    .map((source): Draft => {
      const {
        identity,
        origin,
        deviceVersion: { updatedAt },
      } = source;
      const common = {
        source,
        id: identity.key,
        origin,
        designType: "Custom" as const,
        updatedAt,
        presentation: {
          status: "In progress" as const,
          action: "Continue in Studio",
        },
        detail: "Finish your design in Studio before requesting a quote.",
      };
      if (source.origin === "From idea") {
        const { id, draft } = source.record;
        const session = draft.shapeSession;
        const selectedId = source.deviceVersion.selectedShapeId;
        const revisionIndex =
          session?.attempts.findIndex((attempt) => attempt.id === selectedId) ??
          -1;
        const selected = session?.attempts[revisionIndex];
        const configuration = selectedId
          ? session?.configurations[selectedId]
          : undefined;
        const material =
          (configuration && originalMaterialLabel(configuration)) ||
          draft.material;
        const stones =
          configuration?.placements.map(({ stone }) => stone.label) ?? [];
        const requestedStone = configuration?.gemstonePreference?.stone.label;
        const modelUrl =
          selected?.designId === id &&
          selected.artifact?.kind === "generated-glb"
            ? originalShapeModelPath(selected)
            : undefined;
        const services =
          configuration && selectedOriginalEngravings(configuration);
        const complete =
          configuration &&
          session?.reviewedId === selectedId &&
          customDossierReadiness(configuration, !!modelUrl).locallyComplete;
        return {
          ...common,
          ...(complete && customComplete),
          title: originalDesignDisplayTitle(draft),
          // Each generation stores the reviewed prompt. A newer open edit
          // must never replace the brief of the selected shape.
          brief:
            selected?.prompt ??
            (session?.review?.confirmedContext &&
            session.review.text === session.review.confirmed
              ? session.review.confirmed
              : undefined),
          href: `/design/new/${id}?entry=designs`,
          privateShape:
            modelUrl && selected
              ? {
                  key: JSON.stringify([owner, id, selected.artifact, material]),
                  modelUrl,
                  metalColor: metalPreviewColor(material ?? "White Gold"),
                }
              : undefined,
          details: [
            {
              label: "Shape",
              value: selected
                ? `Revision ${revisionIndex + 1} · ${selected.artifact?.kind === "fixture-glb" ? "Sample shape" : "Selected shape"}`
                : "No shape selected",
            },
            { label: "Material", value: material || "Open decision" },
            {
              label: "Gemstones",
              value:
                [
                  stones.length > 0 &&
                    `${stones.join(", ")} · Placed in preview`,
                  requestedStone &&
                    `${requestedStone} · Requested for jeweler review`,
                ]
                  .filter(Boolean)
                  .join("\n") ||
                (configuration?.gemstoneChoice === "none"
                  ? "None"
                  : "Open decision"),
            },
            {
              label: "Ring size",
              value: configuration?.size || draft.size || "Open decision",
            },
            {
              label: "Personalization",
              value:
                services
                  ?.map(
                    (service) =>
                      ({
                        FINGERPRINT: "Fingerprint",
                        SOUNDWAVE: "SoundWave",
                        TEXT: "Text",
                      })[service],
                  )
                  .join(", ") || (services ? "None" : "Open decision"),
            },
          ],
        };
      }
      const {
        design,
        scope,
        record: { workspace },
      } = source.record;
      const reference = workspace.rings.find(({ id }) => id === initialRingId);
      const active =
        workspace.rings.find(({ id }) => id === workspace.active) ?? reference;
      const query = new URLSearchParams({
        preset: "1",
        design,
        entry: "designs",
        ...(reference?.chapter && { collection: reference.chapter }),
      });

      const complete =
        !source.reviewOptions &&
        workspace.rings.every(
          (ring) =>
            ring.kind === "cart" ||
            (ring.step === "ready" &&
              !ring.checkCart &&
              ring.configuration.variantId &&
              ring.configuration.size),
        );
      const descriptors = workspace.rings.flatMap((ring, index) => {
        const design =
          ring.templateId &&
          ring.configuration &&
          describeCartDesign(
            { templateId: ring.templateId },
            ring.configuration.variantId,
            ring.configuration.stones.map(({ optionId, ...stone }) => ({
              ...stone,
              gemstoneOptionId: optionId,
            })),
          );
        return design
          ? [
              {
                id: ring.id,
                label: workspace.rings.length > 1 ? `Ring ${index + 1} · ` : "",
                design,
              },
            ]
          : [];
      });
      return {
        ...common,
        title: workspace.title ?? "Custom ring design",
        href: `/design/${scope.templateId}?${query}`,
        ...(complete ? customComplete : {}),
        preview: descriptors.find(({ id }) => id === active?.id)?.design,
        referencePreview: true,
        brief:
          active &&
          workspace.creativeByRing?.[active.id]?.confirmedRevision?.prompt,
        references: descriptors,
        details: workspace.rings.flatMap((ring, index) => {
          const label =
            workspace.rings.length > 1 ? `Ring ${index + 1} · ` : "";
          if (!ring.configuration)
            return [
              { label: label + "Shopping bag", value: "Bag reference saved" },
            ];
          const {
            size,
            package: engraving,
            includeMemory,
            textEngraving,
          } = ring.configuration;
          return [
            {
              label: label + "Reference ring size",
              value: size || "Open decision",
            },
            {
              label: label + "Personalization",
              value:
                [
                  engraving &&
                    (engraving !== "NONE" || !textEngraving) &&
                    publicRingPackageNames[engraving],
                  textEngraving && "Text engraving",
                  includeMemory && "Digital Memory preview",
                ]
                  .filter(Boolean)
                  .join(" · ") || "Open decision",
            },
          ];
        }),
      };
    });
}

export function MyDesigns() {
  const { owner, checking, failed, retry } = useStudioOwner(true);
  if (checking) return <MyDesignsSkeleton />;
  if (failed)
    return (
      <div className="grid justify-items-start gap-3 py-6">
        <p role="alert">Your account couldn’t be verified.</p>
        <Button
          type="button"
          variant="customer-secondary"
          size="customer"
          onClick={retry}
        >
          Try again
        </Button>
      </div>
    );
  if (!owner?.accountId)
    return (
      <section className={styles.guestDesigns}>
        <div>
          <h1>My <em>designs</em></h1>
          <p>Sign in to open your saved designs, continue a custom ring in Studio or review a quote.</p>
          <StorefrontLink className={styles.signIn} href={accountSignInHref(href)}>
            Sign in <ArrowUpRight aria-hidden />
          </StorefrontLink>
        </div>
      </section>
    );
  return <OwnedDesignLibrary key={owner.key} owner={owner} />;
}

function OwnedDesignLibrary({ owner }: { owner: StudioOwner }) {
  const query = useSearchParams();
  const accountOwner = owner.key;
  const [deleting, setDeleting] = useState<Draft>();
  const [rename, setRename] = useState<{
    draft: Draft;
    name: string;
    error?: string;
  }>();
  const [mutationPending, setMutationPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    error?: boolean;
    id?: string;
  }>();
  const [localDrafts, setDrafts] = useState<Draft[] | null>();
  const {
    records,
    apply,
    now,
    refresh: refreshQuotes,
    state,
  } = useDesignProgress(accountOwner, !!localDrafts?.length);
  const drafts = useMemo(
    () =>
      localDrafts?.length && !records && state === "loading"
        ? undefined
        : localDrafts &&
          localDrafts.flatMap((draft): Draft[] => {
            const match = matchProgress(
              records,
              accountOwner,
              draft.id,
              draft.updatedAt,
            );
            if (!match) return [draft];
            const progress = effectiveProgress(match, now);
            const status = designStatus(progress.stage);
            if (!status) return [];
            const source = draft.source;
            return [
              {
                ...draft,
                progress,
                commerce: { apply, refresh: refreshQuotes, state },
                presentation: { status, action: "View details" },
                source:
                  progress.stage === "ready"
                    ? source
                    : {
                        ...source,
                        lifecycle: {
                          ...source.lifecycle,
                          activeCommerce: "request",
                        },
                      },
              },
            ];
          }),
    [accountOwner, localDrafts, records, apply, refreshQuotes, state, now],
  );
  const [refresh, setRefresh] = useState(0);
  const mutation = useRef<AbortController>(undefined);
  useLayoutEffect(() => () => mutation.current?.abort(), []);
  useEffect(() => {
    const sync = () => {
      try {
        setDrafts(readDesigns(localStorage, accountOwner));
      } catch {
        setDrafts(null);
      }
    };
    const frame = requestAnimationFrame(sync);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("focus", sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("focus", sync);
    };
  }, [accountOwner, refresh]);

  if (drafts === undefined) return <MyDesignsSkeleton />;
  if (!drafts)
    return (
      <div className="grid justify-items-start gap-3 py-6">
        <p role="alert">Designs saved on this device couldn’t be read.</p>
        <Button
          type="button"
          variant="customer-secondary"
          size="customer"
          onClick={() => setRefresh((value) => value + 1)}
        >
          Try again
        </Button>
      </div>
    );

  const askToDelete = (draft: Draft) => setDeleting(draft);
  function askToRename(draft: Draft) {
    setRename({ draft, name: draft.title });
  }
  async function updateLibrary<T>(run: () => T) {
    if (mutation.current) return;
    const controller = new AbortController();
    mutation.current = controller;
    setMutationPending(true);
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(10_000),
    ]);
    try {
      return await withCurrentAccountSession(async (session) => {
        signal.throwIfAborted();
        return sameStudioOwner(owner, session) ? run() : undefined;
      });
    } catch {
      return undefined;
    } finally {
      mutation.current = undefined;
      if (!controller.signal.aborted) {
        setMutationPending(false);
        setRefresh((value) => value + 1);
      }
    }
  }
  async function copyDraft(draft: Draft) {
    if (mutation.current) return;
    const id = await updateLibrary(() =>
      duplicateDeviceDesign(
        localStorage,
        draft.source,
        owner.key,
        crypto.randomUUID(),
      ),
    );
    setFeedback(
      id
        ? { message: "Copy saved on this device.", id }
        : {
            message:
              "Couldn’t copy this design. Review the current draft and try again.",
            error: true,
          },
    );
  }
  function draftMenu(draft: Draft, className?: string) {
    if (draft.progress && draft.progress.stage !== "ready") return null;
    const editable = canManageDeviceDesign(draft.source);
    if (!editable) return null;
    return (
      <DraftMenu
        title={draft.title}
        className={className}
        disabled={mutationPending}
        onRename={editable ? () => askToRename(draft) : undefined}
        onCopy={
          canDuplicateDeviceDesign(draft.source)
            ? () => void copyDraft(draft)
            : undefined
        }
        onDelete={editable ? () => askToDelete(draft) : undefined}
      />
    );
  }

  const sorted = [...drafts].sort(newestFirst);
  const target = query.get("design");
  return (
    <>
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={styles.feedback}
        >
          {feedback.message}
          {feedback.id && (
            <StorefrontLink
              className="ml-2 underline"
              href={href + "?" + new URLSearchParams({ design: feedback.id })}
            >
              View copy
            </StorefrontLink>
          )}
        </p>
      )}
      {target && !sorted.some((d) => d.id === target) && (
        <p role="status">This design is unavailable.</p>
      )}
      {sorted.length ? (
        <div>
          <DesignPool
            key={JSON.stringify([
              accountOwner,
              query.toString(),
              sorted.map((d) => [d.id, d.updatedAt]),
            ])}
            owner={accountOwner}
            target={target}
            resume={query.get("resume") === "1"}
            designs={sorted}
            menu={(design) =>
              draftMenu(sorted.find((d) => d.id === design.id)!)
            }
            details={(design) => (
              <PoolDetails key={design.id + design.presentation.status} draft={sorted.find((d) => d.id === design.id)!} />
            )}
          />
        </div>
      ) : (
        <section className={styles.empty}>
          <h2>Your collection starts here</h2>
          <p>
            Start a custom design in Studio. Drafts you save here are kept on
            this device.
          </p>
          <StorefrontLink href="/design">
            Start a design <ArrowUpRight aria-hidden />
          </StorefrontLink>
        </section>
      )}
      <StandardConfirmation
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined);
        }}
        title="Delete this draft?"
        description="This removes the saved Studio draft from this device. Your shopping bag and orders stay as they are."
        cancelLabel="Keep draft"
        confirmLabel="Delete draft"
        destructive
        cancelVariant="customer-secondary"
        confirmVariant="customer-destructive"
        failureMessage="This draft may have changed or couldn’t be deleted. Try again."
        onConfirm={async () => {
          if (!deleting) return false;
          const result = await updateLibrary(() =>
            deleteDeviceDesign(localStorage, deleting.source, owner.key),
          );
          const removed = result?.state === "confirmed";
          if (removed) {
            setFeedback({ message: "Draft deleted from this device." });
          }
          return removed;
        }}
      />
      <OperationalDialog
        open={Boolean(rename)}
        onOpenChange={(open) => {
          if (!open) setRename(undefined);
        }}
        pending={mutationPending}
        title="Rename design"
        description="The new name will appear in My Designs on this device."
      >
        {rename && (
          <form
            className="grid gap-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const renamed = await updateLibrary(() =>
                renameDeviceDesign(
                  localStorage,
                  rename.draft.source,
                  owner.key,
                  rename.name,
                ),
              );
              if (renamed) {
                setRename(undefined);
                setFeedback({ message: "Design renamed." });
              } else
                setRename({
                  ...rename,
                  error:
                    "The design couldn’t be renamed. Close this dialog and open the latest draft to try again.",
                });
            }}
          >
            <label className={customerUi.label}>
              Design name
              <Input
                required
                className={customerUi.control}
                value={rename.name}
                maxLength={
                  rename.draft.source.origin === "From idea"
                    ? originalDesignTitleLimit
                    : 160
                }
                disabled={mutationPending}
                onChange={(event) =>
                  setRename({
                    ...rename,
                    name: event.target.value,
                    error: undefined,
                  })
                }
              />
            </label>
            {rename.error && (
              <p role="alert" className="text-sm text-customer-error">
                {rename.error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="customer-secondary"
                size="customer"
                disabled={mutationPending}
                onClick={() => setRename(undefined)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="customer-primary"
                size="customer"
                disabled={
                  !rename.name.trim() ||
                  rename.name.trim() === rename.draft.title
                }
                pending={mutationPending}
                pendingLabel="Saving…"
              >
                Save name
              </Button>
            </div>
          </form>
        )}
      </OperationalDialog>
    </>
  );
}

const touchTarget = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";
function DraftMenu({
  title,
  className,
  onRename,
  onCopy,
  onDelete,
  disabled,
}: {
  title: string;
  className?: string;
  onRename?: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
  disabled?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="customer-icon"
          size="customer-icon-sm"
          className={cn(touchTarget, className)}
          disabled={disabled}
          aria-label={`Options for ${title}`}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        collisionPadding={12}
        className={styles.rowMenuPopup}
        data-lenis-prevent
      >
        {onRename && (
          <DropdownMenuItem className={styles.menuItem} onSelect={onRename}>
            Rename
          </DropdownMenuItem>
        )}
        {onCopy && (
          <DropdownMenuItem className={styles.menuItem} onSelect={onCopy}>
            Duplicate design
          </DropdownMenuItem>
        )}
        {onDelete && (
          <>
            {(onRename || onCopy) && <DropdownMenuSeparator />}
            <DropdownMenuItem
              className={styles.menuItem}
              variant="destructive"
              onSelect={onDelete}
            >
              Delete draft
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PoolDetails({ draft }: { draft: Draft }) {
  const quote = draft.progress?.stage === "quoted" ? draft.progress : undefined;
  const [tab, setTab] = useState(quote ? "quote" : "specs");
  const tabs = useRef<HTMLDivElement>(null);

  // Follow the actual label widths, including font loading and the third tab on quoted designs.
  useLayoutEffect(() => {
    const list = tabs.current;
    if (!list) return;
    const labels = list.querySelectorAll<HTMLElement>('[role="tab"]');
    const align = () => {
      const current = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!current) return;
      list.style.setProperty("--tab-start", current.offsetLeft + "px");
      list.style.setProperty("--tab-scale", String(current.offsetWidth / 100));
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(list);
    labels.forEach(label => observer.observe(label));
    return () => observer.disconnect();
  }, [tab]);

  return (
    <>
      <Tabs.Root value={tab} onValueChange={setTab} data-design-tabs="" data-priced={quote ? "" : undefined}>
        <Tabs.List ref={tabs} aria-label="Design details">
          {quote && <Tabs.Trigger value="quote">Quote details</Tabs.Trigger>}
          <Tabs.Trigger value="specs">Specifications</Tabs.Trigger>
          <Tabs.Trigger value="brief">Design brief</Tabs.Trigger>
        </Tabs.List>
        {quote && (
          <Tabs.Content forceMount value="quote" inert={tab !== "quote"}>
            <div data-quote-details="">
              {quote.breakdown ? (
                <>
                  <p>{quote.breakdown.explanation}</p>
                  <dl>
                    {quote.breakdown.lines.map(({ label, amount }, index) => (
                      <div key={index}>
                        <dt>{label}</dt>
                        <dd><PriceAmount amount={amount} /></dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : <p>A breakdown isn’t available for this quote.</p>}
            </div>
          </Tabs.Content>
        )}
        <Tabs.Content forceMount value="specs" inert={tab !== "specs"}>
          <dl>
            {draft.references?.map(({ label, design }) => (
              <CatalogReferenceDetails
                key={label}
                label={label}
                design={design}
                title={draft.title}
              />
            ))}
            {draft.details.map(({ label, value }) => (
              <PoolField
                key={label}
                label={label.replace("Reference ring size", "Ring size")}
                value={value === "No personalization" ? "None" : value}
              />
            ))}
          </dl>
        </Tabs.Content>
        <Tabs.Content forceMount value="brief" inert={tab !== "brief"}>
          {draft.brief ? (
            <blockquote>
              <p>{draft.brief}</p>
            </blockquote>
          ) : (
            <p data-empty-brief="">
              No confirmed brief is saved for this design.
            </p>
          )}
        </Tabs.Content>
        {quote && (
          <div data-revision="">
            <span>Try new options in version {quote.quoteVersion + 1} with the same ring blank.</span>
            <Button asChild variant="customer-primary" size="customer">
              <StorefrontLink href={draft.href} prefetch={false}>
                Revise in Studio <ArrowUpRight aria-hidden />
              </StorefrontLink>
            </Button>
          </div>
        )}
      </Tabs.Root>
      <DesignNextStep
        key={draft.id + draft.progress?.stage}
        title={draft.title}
        owner={draft.source.identity.owner}
        progress={draft.progress}
        detail={draft.detail}
        action={draft.presentation.action}
        studio={draft.href}
        commerce={draft.commerce}
      />
    </>
  );
}

function PoolField({ label, value }: { label: string; value: string }) {
  const Icon = label.endsWith("Ring size")
    ? MoveHorizontal
    : label.endsWith("Personalization")
      ? PencilLine
      : label.endsWith("Gemstones")
        ? Gem
        : Layers;
  return (
    <div data-spec={label}>
      <dt>
        <Icon aria-hidden strokeWidth={1.4} />
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

function useReferenceConfiguration(
  design?: DesignPreviewDescriptor,
  enabled = true,
) {
  const request = useCatalogRequest(
    design && enabled ? designCatalogUrl(design) : undefined,
  );
  const result = studioRingSchema.safeParse(request.data).data;
  const catalog =
    result?.templateId === design?.templateId ? result : undefined;
  const material = design && matchingVariant(design, catalog)?.materialName;
  return { catalog, material, loading: request.loading };
}

function matchingVariant(
  design: DesignPreviewDescriptor,
  catalog: ReturnType<typeof studioRingSchema.parse> | undefined,
) {
  if (!catalog || catalog.templateId !== design.templateId) return;
  return catalog.variants.find(({ id }) => id === design.variantId);
}

function CatalogReferenceDetails({
  label,
  design,
  title,
}: {
  label: string;
  design: DesignPreviewDescriptor;
  title: string;
}) {
  const { catalog, material, loading } = useReferenceConfiguration(design);
  const gems = design.stones.map(
    ({ optionId, certified, slotNumber }) =>
      (certified ? catalog?.certifiedOptions : catalog?.standardStones)?.find(
        (option) =>
          option.variantId === design.variantId &&
          option.optionId === optionId &&
          option.slotNumber === slotNumber,
      )?.name,
  );
  const metal =
    material ?? (loading ? "Loading…" : "Catalog details unavailable");
  const stones = gems.every(Boolean)
    ? gems.join(", ")
    : `${gems.length} selected`;
  return (
    <>
      <PoolField label={label + "Material"} value={metal} />
      <PoolField
        label={label + "Gemstones"}
        value={gems.length ? stones : "None added"}
      />
      {catalog && catalog.name !== title && (
        <PoolField label={label + "Source preset"} value={catalog.name} />
      )}
    </>
  );
}
