"use client";

import Image from "next/image";
import { type ChangeEvent, type RefObject, memo, useMemo, useState, useEffect } from "react";
import { Loader2, Pencil, Package, Trash2, X, Tag, ShoppingCart, BarChart2, Plus, Minus, RefreshCw, ImageIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SkuBadge } from "@/components/shared/SkuBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { CloudUploadIcon, CpuIcon, Link06Icon } from "hugeicons-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type {
  Product,
  KitCategory,
  ProductSpecification,
} from "@/types/product-types";
import { categoryConfig } from "@/types/product-types";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

export type PanelMode = null | "detail" | "create" | "edit" | "stock-entry";

export interface ProductFormInput {
  name: string;
  description: string;
  price: number;
  image_url: string;
  specs_config: ProductSpecification;
  // Deprecated fields, kept for type compatibility if needed elsewhere
  category: KitCategory;
  sku: string;
  stock: number;
}

export const emptyProductForm: ProductFormInput = {
  name: "",
  description: "",
  price: 0,
  image_url:
    "https://images.unsplash.com/photo-1558171813-4c088753af8f?w=800&q=80",
  specs_config: {
    sensors: {
      light: false,
      humidity: false,
      temperature: false,
      soil_moisture: false,
    },
    relays: {
      relay_1: "",
      relay_2: "",
      relay_3: "",
      relay_4: "",
    },
  },
  // Default deprecated fields
  category: "starter",
  sku: "",
  stock: 0,
};

export function toProductForm(product: Product): ProductFormInput {
  return {
    name: product.name,
    description: product.description,
    price: Number(product.price),
    image_url: product.image_url,
    specs_config: product.specs_config || emptyProductForm.specs_config, // Fallback for old data
    // Deprecated fields
    category: product.specs_config?.category || "starter",
    sku: product.sku,
    stock: product.stock_quantity,
  };
}

export function isProductFormEqual(a: ProductFormInput, b: ProductFormInput) {
  // This function may need more careful comparison now
  return (
    a.name === b.name &&
    a.description === b.description &&
    a.price === b.price &&
    a.image_url === b.image_url &&
    JSON.stringify(a.specs_config) === JSON.stringify(b.specs_config)
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

interface ProductSidePanelProps {
  wrapperRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  panelMode: PanelMode;
  selectedProduct: Product | null;
  draftProduct: ProductFormInput;
  setDraftProduct: React.Dispatch<React.SetStateAction<ProductFormInput>>;
  isSaving: boolean;
  isDirty?: boolean;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onSave: () => void;
  onCancelEdit: () => void;
  onSaveStockEntry: (payload: {
    quantity: number;
    secretKey: string;
    productId: string;
  }) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

export const ProductSidePanel = memo(function ProductSidePanel({
  wrapperRef,
  contentRef,
  panelMode,
  selectedProduct,
  draftProduct,
  setDraftProduct,
  isSaving,
  isDirty = false,
  onClose,
  onEdit,
  onDelete,
  onSave,
  onCancelEdit,
  onSaveStockEntry,
  onDirtyChange,
}: ProductSidePanelProps) {
  const [quantity, setQuantity] = useState(100);
  const [secretKey, setSecretKey] = useState("");
  const [showAddStockConfirm, setShowAddStockConfirm] = useState(false);

  // Inform the parent hook about dirty state changes for the stock entry form
  useEffect(() => {
    if (panelMode === "stock-entry") {
      const isDirty = quantity !== 100 || secretKey !== "";
      onDirtyChange(isDirty);
    }
    // No dependency on onDirtyChange to avoid re-renders
  }, [quantity, secretKey, panelMode]);

  useEffect(() => {
    if (panelMode === "stock-entry") {
      setQuantity(100);
      setSecretKey("");
    }
  }, [panelMode, selectedProduct]);

  const generateSecretKey = () => {
    const randomKey = Array(32)
      .fill(null)
      .map(() => Math.round(Math.random() * 15).toString(16))
      .join("");
    setSecretKey(randomKey.toUpperCase());
  };

  const handleSaveStockEntry = () => {
    if (selectedProduct) {
      onSaveStockEntry({
        quantity,
        secretKey,
        productId: selectedProduct.id,
      });
      setShowAddStockConfirm(false);
    }
  };

  const dynamicSku = useMemo(() => {
    const sensors = draftProduct.specs_config?.sensors;
    const relays = draftProduct.specs_config?.relays;
    const activeSensors = sensors ? Object.values(sensors).filter(Boolean).length : 0;
    const activeRelays = relays ? Object.values(relays).filter(
      (r) => r && (r as string).trim() !== "",
    ).length : 0;
    return `OP-${activeSensors}S-${activeRelays}R`;
  }, [draftProduct.specs_config]);

  const handleInputChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setDraftProduct((prev) => ({
      ...prev,
      [name]:
        name === "price" || name === "comparePrice" || name === "stock"
          ? parseFloat(value) || 0
          : value,
    }));
  };

  const handleSpecsChange = (
    type: "sensors" | "relays",
    key: string,
    value: string | boolean,
  ) => {
    setDraftProduct((prev) => ({
      ...prev,
      specs_config: {
        ...prev.specs_config,
        [type]: {
          ...prev.specs_config[type],
          [key]: value,
        },
      },
    }));
  };

  const categoryInfo = selectedProduct
    ? categoryConfig[selectedProduct.specs_config?.category || "starter"]
    : null;

  return (
    <div
      ref={wrapperRef}
      className="sticky top-24 h-[calc(100vh-110px)] w-0 shrink-0 self-start overflow-hidden pb-6 will-change-[width]"
    >
      <div ref={contentRef} className="h-full w-115 opacity-0">
        <Card className="flex h-full flex-col border-ink/6 bg-white/95 shadow-lg">
          {/* ── Header ── */}
          <div className="flex items-start justify-between gap-4 border-b border-ink/6 px-6 py-5">
            <div>
              <CardTitle className="flex items-center gap-3 text-[22px] leading-tight tracking-tight text-ink sm:text-2xl">
                {panelMode === "detail" && "Product detail"}
                {panelMode === "create" && "New product"}
                {panelMode === "edit" && "Edit product"}
                {panelMode === "stock-entry" && (
                  <>
                    <span>Inventory Entry</span>
                    {selectedProduct && <SkuBadge sku={selectedProduct.sku} />}
                  </>
                )}
              </CardTitle>
              <CardDescription className="mt-1 text-sm text-ink-light/80">
                {panelMode === "detail" &&
                  "Inspect product details · click Edit to modify"}
                {panelMode === "create" &&
                  "Fill in fields to create a new product"}
                {panelMode === "edit" &&
                  `Editing: ${selectedProduct?.name ?? ""}`}
                {panelMode === "stock-entry" &&
                  "Add new device stock for a product"}
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-xl text-ink-light hover:text-ink"
              onClick={onClose}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* ── Body ── */}
          <CardContent className="min-h-0 flex-1 overflow-y-auto p-3">
            {/* Detail view */}
            {panelMode === "detail" && selectedProduct && (
              <div className="space-y-6">
                <div className="overflow-hidden rounded-3xl border border-ink/6 bg-paper/65">
                  {selectedProduct.image_url ? (
                    <Image
                      src={selectedProduct.image_url}
                      alt={selectedProduct.name}
                      width={720}
                      height={420}
                      unoptimized
                      className="h-52 w-full object-cover"
                    />
                  ) : (
                    <div className="h-52 w-full flex items-center justify-center bg-muted">
                      <ImageIcon className="h-12 w-12 text-muted-foreground/30" />
                    </div>
                  )}
                </div>

                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-2xl font-semibold tracking-tight text-ink">
                      {selectedProduct.name}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {categoryInfo && (
                        <Badge
                          variant="secondary"
                          className={cn(
                            "rounded-lg",
                            categoryInfo.bgColor,
                            categoryInfo.color,
                          )}
                        >
                          {categoryInfo.label}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-ink">
                        {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(selectedProduct.price))}
                    </div>
                    {false && (
                      <div className="text-sm text-slate-400 line-through"></div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-ink/6 bg-ink/2 p-4">
                    <div className="flex items-center gap-2 text-xs font-medium tracking-wider text-ink-light/60 uppercase">
                      <BarChart2 className="h-3.5 w-3.5" />
                      Stock Level
                    </div>
                    <div
                      className={cn(
                        "mt-1 text-lg font-semibold",
                        selectedProduct.stock_quantity < 10
                          ? "text-amber-600"
                          : "text-ink",
                      )}
                    >
                      {selectedProduct.stock_quantity} units
                    </div>
                  </div>
                  <div className="rounded-2xl border border-ink/6 bg-ink/2 p-4">
                    <div className="flex items-center gap-2 text-xs font-medium tracking-wider text-ink-light/60 uppercase">
                      <Tag className="h-3.5 w-3.5" />
                      SKU
                    </div>
                    <div className="mt-1">
                      <SkuBadge sku={selectedProduct.sku} />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-medium text-ink">
                    Description
                  </div>
                  <p className="text-sm leading-relaxed text-ink-light/90">
                    {selectedProduct.description}
                  </p>
                </div>
              </div>
            )}

            {/* Create/Edit view */}
            {(panelMode === "create" || panelMode === "edit") && (
              <div className="space-y-6">
                {/* Product Info */}
                <div className="space-y-4 p-4 border rounded-lg">
                    <h3 className="font-semibold text-lg">Product Information</h3>
                    <div className="space-y-2">
                        <Label htmlFor="name">Product Name</Label>
                        <Input id="name" name="name" value={draftProduct.name} onChange={handleInputChange} placeholder="e.g., OrchidPal Starter Kit"/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="sku">SKU</Label>
                        {panelMode === "create" ? (
                          <Input
                            id="sku"
                            name="sku"
                            value={draftProduct.sku}
                            onChange={handleInputChange}
                            placeholder={dynamicSku}
                            className="font-mono"
                          />
                        ) : (
                          <Input readOnly value={draftProduct.sku || selectedProduct?.sku || ""} className="font-mono bg-muted" />
                        )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea id="description" name="description" value={draftProduct.description} onChange={handleInputChange} placeholder="Product features and capabilities..." />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="price">Base Price (VNĐ)</Label>
                        <Input id="price" name="price" type="number" value={draftProduct.price} onChange={handleInputChange} placeholder="500000" />
                    </div>
                </div>

                {/* Media Upload */}
                <div className="p-4 border rounded-lg">
                    <h3 className="font-semibold text-lg mb-2">Media Upload</h3>
                    {panelMode === 'create' ? (
                      <div className="border-2 border-dashed border-muted rounded-lg p-6 text-center">
                        <CloudUploadIcon className="w-10 h-10 mx-auto text-muted-foreground" />
                        <p className="mt-2 text-sm text-muted-foreground">Drag & drop or click to upload</p>
                        <p className="text-xs text-muted-foreground/80 mt-1">Image preview will appear here</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <Label htmlFor="image_url">Image Link</Label>
                        <Input id="image_url" name="image_url" value={draftProduct.image_url} onChange={handleInputChange} placeholder="https://images.example.com/my-image.jpg" />
                        {draftProduct.image_url && (
                          <div className="overflow-hidden rounded-3xl border border-ink/6">
                            <Image src={draftProduct.image_url} alt={draftProduct.name || 'product image'} width={720} height={420} unoptimized className="h-40 w-full object-cover" />
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground">Paste an image URL above. File uploads are not allowed in edit mode.</p>
                      </div>
                    )}
                </div>

                {/* Hardware Config */}
                <div className="space-y-4 rounded-lg border p-4">
                  <h3 className="text-lg font-semibold">
                    Hardware Configuration
                  </h3>
                  {/* Sensors */}
                  <div className="space-y-3">
                    <Label>Sensors Selector</Label>
                    {Object.keys(draftProduct.specs_config?.sensors ?? {}).map(
                      (key) => (
                        <div
                          key={key}
                          className="flex items-center justify-between rounded-md bg-slate-50 p-3"
                        >
                          <Label
                            htmlFor={`sensor-${key}`}
                            className="font-normal capitalize"
                          >
                            {key.replace("_", " ")}
                          </Label>
                          <Switch
                            id={`sensor-${key}`}
                            checked={
                              draftProduct.specs_config.sensors[
                                key as keyof ProductSpecification["sensors"]
                              ]
                            }
                            onCheckedChange={(checked) =>
                              handleSpecsChange("sensors", key, checked)
                            }
                          />
                        </div>
                      ),
                    )}
                  </div>
                  {/* Relays */}
                  <div className="space-y-3">
                    <Label>Actuators Assignment</Label>
                    {Object.keys(draftProduct.specs_config?.relays ?? {}).map(
                      (key, index) => (
                        <div key={key} className="space-y-1">
                          <Label
                            htmlFor={`relay-${key}`}
                            className="text-xs font-medium text-slate-600"
                          >
                            Relay {index + 1}
                          </Label>
                          <Input
                            id={`relay-${key}`}
                            value={
                              draftProduct.specs_config.relays[
                                key as keyof ProductSpecification["relays"]
                              ] || ""
                            }
                            onChange={(e) =>
                              handleSpecsChange("relays", key, e.target.value)
                            }
                            placeholder="e.g., Water Pump, Fan..."
                          />
                        </div>
                      ),
                    )}
                  </div>
                </div>

                {/* SKU, Stock, Status */}
                <div className="space-y-4 rounded-lg border p-4">
                  <h3 className="text-lg font-semibold">Inventory & Status</h3>
                  <div className="space-y-2">
                    <Label>Stock Quantity</Label>
                    <Input readOnly value="0" disabled className="bg-muted" />
                    <p className="text-xs text-muted-foreground">
                      Stock is managed via device registration after creation.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Publish Status</Label>
                    <div className="flex items-center justify-between rounded-md bg-slate-50 p-3">
                      <span className="font-medium text-slate-600">
                        Unpublished
                      </span>
                      <Switch disabled checked={false} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Product will not be visible in the public shop.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Stock Entry View */}
            {panelMode === "stock-entry" && selectedProduct && (
              <div className="space-y-6 p-1">
                {/* Product Summary */}
                <div className="space-y-3 rounded-2xl border bg-slate-50/50 p-4">
                  <div>
                    <h3 className="text-lg font-semibold">
                      {selectedProduct.name}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Product configuration summary:
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center gap-2 rounded-lg border bg-white p-3">
                      <CpuIcon className="text-orchid-600 h-5 w-5" />
                      <div>
                        <p className="text-xs text-slate-500">Sensors</p>
                        <p className="text-sm font-medium text-ink">
                          {
                            Object.values(
                              selectedProduct.specs_config?.sensors || {},
                            ).filter(Boolean).length
                          }{" "}
                          Active
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border bg-white p-3">
                      <Link06Icon className="h-5 w-5 text-sky-600" />
                      <div>
                        <p className="text-xs text-slate-500">Relays</p>
                        <p className="text-sm font-medium text-ink">
                          {
                            Object.values(
                              selectedProduct.specs_config?.relays || {},
                            ).filter((v) => v).length
                          }{" "}
                          Assigned
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Batch Configuration */}
                <div className="space-y-4 rounded-2xl border p-4">
                  <h3 className="text-lg font-semibold">Batch Configuration</h3>

                  <div className="space-y-3 pt-2">
                    <Label>Quantity</Label>
                    <div className="flex flex-1 items-center gap-4">
                      <Slider
                        value={[quantity]}
                        onValueChange={(vals) => setQuantity(vals[0])}
                        min={1}
                        max={500}
                        step={1}
                        className="flex-1"
                      />
                      <div className="flex h-9 w-30 items-center overflow-hidden rounded-lg border border-input bg-transparent transition-all focus-within:border-orchid-main focus-within:ring-1 focus-within:ring-orchid-main">
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={quantity}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val <= 500 && val >= 1) setQuantity(val);
                          }}
                          onBlur={() => {
                            if (quantity < 1) setQuantity(1);
                          }}
                          className="w-full appearance-none bg-transparent pl-3 text-sm font-medium text-ink focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <div className="flex flex-col border-l border-input">
                          <button
                            type="button"
                            onClick={() =>
                              setQuantity((prev) => Math.min(500, prev + 1))
                            }
                            className="flex w-8 flex-1 items-center justify-center border-b border-input text-muted-foreground transition-colors hover:bg-orchid-main/5 hover:text-orchid-main"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setQuantity((prev) => Math.max(1, prev - 1))
                            }
                            className="flex w-8 flex-1 items-center justify-center text-muted-foreground transition-colors hover:bg-orchid-main/5 hover:text-orchid-main"
                          >
                            <Minus className="h-3.5 w-3.5" strokeWidth={2} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <Label htmlFor="secret_key">Secret Key</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="secret_key"
                        name="secret_key"
                        value={secretKey}
                        onChange={(e) => setSecretKey(e.target.value)}
                        placeholder="A secure key for this batch..."
                        className="font-mono"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={generateSecretKey}
                        className="rounded-lg"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Serial Preview */}
                <div className="rounded-2xl border bg-blue-50/50 p-4 text-blue-800">
                  <h4 className="text-md font-semibold">Serial Preview</h4>
                  <p className="mt-1 font-mono text-sm tracking-tight text-blue-800/90">
                    SN-OP-
                    {String(selectedProduct.stock_quantity + 1).padStart(
                      4,
                      "0",
                    )}
                    <span className="font-sans text-blue-700/80"> to </span>
                    SN-OP-
                    {String(selectedProduct.stock_quantity + quantity).padStart(
                      4,
                      "0",
                    )}
                  </p>
                </div>
              </div>
            )}
          </CardContent>

          {/* ── Footer ── */}
          {panelMode === "detail" && selectedProduct && (
            <div className="flex shrink-0 gap-3 border-t border-ink/6 bg-white/50 px-6 py-5 backdrop-blur-sm">
              <Button
                variant="outline"
                className="flex-1 rounded-2xl border-ink/10 hover:bg-ink/5"
                onClick={() => onEdit(selectedProduct)}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Edit Product
              </Button>
              <Button
                variant="outline"
                className="rounded-2xl border-red-100 text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => onDelete(selectedProduct)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}

          {(panelMode === "create" || panelMode === "edit") && (
            <div className="flex shrink-0 gap-3 border-t border-ink/6 bg-white/50 px-6 py-5 backdrop-blur-sm">
              <Button
                variant="ghost"
                className="flex-1 rounded-2xl text-ink-light hover:bg-ink/5"
                onClick={onCancelEdit}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                className="hover:bg-orchid-dark flex-1 rounded-2xl bg-orchid-main"
                onClick={onSave}
                disabled={isSaving || !isDirty}
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : panelMode === "create" ? (
                  "Create Product"
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          )}

          {panelMode === "stock-entry" && (
            <div className="flex shrink-0 gap-3 border-t border-ink/6 bg-white/50 px-6 py-5 backdrop-blur-sm">
              <Button
                variant="ghost"
                className="flex-1 rounded-2xl text-ink-light hover:bg-ink/5"
                onClick={onClose}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                className="hover:bg-orchid-dark flex-1 rounded-2xl bg-orchid-main"
                onClick={() => setShowAddStockConfirm(true)}
                disabled={isSaving || !secretKey || quantity < 1}
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Add Stock to Inventory"
                )}
              </Button>
            </div>
          )}
        </Card>
      </div>

      {/* Add Stock Confirmation Dialog */}
      <Dialog open={showAddStockConfirm} onOpenChange={setShowAddStockConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Inventory Update</DialogTitle>
            <DialogDescription>
              You are about to add{" "}
              <span className="font-bold text-ink">{quantity}</span> new
              device(s) for product{" "}
              <span className="font-bold text-ink">
                {selectedProduct?.name}
              </span>
              . This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setShowAddStockConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveStockEntry}
              className="hover:bg-orchid-dark bg-orchid-main"
            >
              Confirm & Add Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
});
