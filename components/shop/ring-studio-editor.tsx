"use client";

import { useMemo, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import { Copy, RotateCcw, Sparkles } from "lucide-react";
import {
  DEFAULT_RING_CONFIG,
  RING_ENGRAVING_OPTIONS,
  RING_FINISH_OPTIONS,
  RING_METAL_OPTIONS,
  RING_STONE_OPTIONS,
  RING_WIDTH_OPTIONS,
  buildDesignCode,
  type RingEngraving,
  type RingFinish,
  type RingStudioConfig,
  type RingWidth,
} from "@/components/shop-3d/ring-studio-config";

const RingEditorCanvas = dynamic(
  () =>
    import("@/components/shop-3d/ring-editor-canvas").then(
      (mod) => mod.RingEditorCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="ring-studio-canvas ring-studio-canvas--loading">
        <span className="bioring-label text-shop-muted">Loading 3D preview…</span>
      </div>
    ),
  },
);

type RingStudioEditorProps = {
  productId: string;
  productName: string;
};

type OptionGroupProps = {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (value: string) => void;
};

function OptionGroup({ label, value, options, onChange }: OptionGroupProps) {
  return (
    <div className="ring-studio-option-group">
      <span className="ring-studio-option-label">{label}</span>
      <div className="ring-studio-option-row">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`ring-studio-option-btn ${value === opt.id ? "ring-studio-option-btn--active" : ""}`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RingStudioEditor({ productId, productName }: RingStudioEditorProps) {
  const [config, setConfig] = useState<RingStudioConfig>(DEFAULT_RING_CONFIG);
  const [copied, setCopied] = useState(false);

  const designCode = useMemo(
    () => buildDesignCode(config, productId),
    [config, productId],
  );

  const update = <K extends keyof RingStudioConfig>(key: K, value: RingStudioConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(designCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="ring-studio"
      className="ring-studio-section bioring-section-padding px-6"
      aria-label="Ring Studio editor"
    >
      <div className="bioring-container">
        <header className="ring-studio-header detail-fade-up mb-12 text-center md:mb-16">
          <p className="bioring-label shop-section-label mb-4">Ring Studio</p>
          <h2 className="bioring-section-title mb-4 text-ring-primary">
            Design your <span className="bioring-title-accent italic">ring</span>
          </h2>
          <p className="mx-auto max-w-2xl bioring-body-lg text-shop-body">
            Customize metal, width, finish, and engraving in real time — then
            bring your design code to the atelier for biometric capture.
          </p>
          <div className="promo-head-line mx-auto mt-6" />
        </header>

        <div className="ring-studio-layout detail-fade-up">
          <div className="ring-studio-preview">
            <div className="ring-studio-preview-frame">
              <RingEditorCanvas config={config} />
              <div className="ring-studio-preview-hint">
                <span className="bioring-label text-shop-muted">Drag to rotate</span>
              </div>
            </div>
            <p className="ring-studio-product-name">{productName}</p>
          </div>

          <div className="ring-studio-controls">
            <div className="ring-studio-controls-head">
              <Sparkles size={16} className="text-ring-accent" />
              <span className="bioring-label text-ring-accent">Customize</span>
            </div>

            <div className="ring-studio-metal-swatches">
              <span className="ring-studio-option-label">Metal</span>
              <div className="ring-studio-swatch-row">
                {RING_METAL_OPTIONS.map((metal) => (
                  <button
                    key={metal.id}
                    type="button"
                    title={metal.label}
                    onClick={() => update("metal", metal.id)}
                    className={`ring-studio-swatch ${config.metal === metal.id ? "ring-studio-swatch--active" : ""}`}
                    style={{ "--swatch-color": metal.hex } as CSSProperties}
                    aria-label={metal.label}
                  />
                ))}
              </div>
              <span className="ring-studio-swatch-caption">
                {RING_METAL_OPTIONS.find((m) => m.id === config.metal)?.label}
              </span>
            </div>

            <div className="ring-studio-option-group">
              <span className="ring-studio-option-label">Band width</span>
              <div className="ring-studio-option-row">
                {RING_WIDTH_OPTIONS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => update("width", w as RingWidth)}
                    className={`ring-studio-option-btn ${config.width === w ? "ring-studio-option-btn--active" : ""}`}
                  >
                    {w} mm
                  </button>
                ))}
              </div>
            </div>

            <OptionGroup
              label="Finish"
              value={config.finish}
              options={RING_FINISH_OPTIONS}
              onChange={(v) => update("finish", v as RingFinish)}
            />

            <OptionGroup
              label="Engraving"
              value={config.engraving}
              options={RING_ENGRAVING_OPTIONS}
              onChange={(v) => update("engraving", v as RingEngraving)}
            />

            <div className="ring-studio-option-group">
              <span className="ring-studio-option-label">Accent stone</span>
              <div className="ring-studio-stone-row">
                {RING_STONE_OPTIONS.map((stone) => (
                  <button
                    key={stone.id}
                    type="button"
                    onClick={() => update("stone", stone.id)}
                    className={`ring-studio-stone-btn ${config.stone === stone.id ? "ring-studio-stone-btn--active" : ""}`}
                  >
                    {stone.id !== "none" && (
                      <span
                        className="ring-studio-stone-dot"
                        style={{ background: stone.hex }}
                      />
                    )}
                    {stone.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ring-studio-code-panel">
              <div className="ring-studio-code-top">
                <span className="bioring-label text-shop-muted">Design code</span>
                <div className="ring-studio-code-actions">
                  <button
                    type="button"
                    onClick={() => setConfig(DEFAULT_RING_CONFIG)}
                    className="ring-studio-icon-btn"
                    aria-label="Reset design"
                  >
                    <RotateCcw size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="ring-studio-icon-btn"
                    aria-label="Copy design code"
                  >
                    <Copy size={15} />
                  </button>
                </div>
              </div>
              <code className="ring-studio-code">{designCode}</code>
              {copied && (
                <span className="ring-studio-code-copied bioring-body-sm text-ring-accent">
                  Copied to clipboard
                </span>
              )}
              <p className="ring-studio-code-note bioring-body-sm text-shop-muted">
                Present this code at the atelier to continue your O2O journey.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
