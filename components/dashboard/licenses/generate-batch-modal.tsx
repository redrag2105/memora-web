"use client";

import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { format } from "date-fns";
import { CalendarIcon, Loader2, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { productTypeConfig, LicenseKey } from "@/types/license-types";
import { toast } from "sonner";

interface GenerateBatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (data: { 
    name: string; 
    quantity: number; 
    type: LicenseKey["productType"]; 
    expiry?: string 
  }) => Promise<void>;
  onImport?: (payload: { name: string; type: LicenseKey['productType']; expiry?: string | undefined; codes: string[] }) => Promise<void>;
}

export function GenerateBatchModal({
  isOpen,
  onClose,
  onGenerate,
  onImport,
}: GenerateBatchModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(50);
  const [type, setType] = useState<LicenseKey["productType"]>("starter_kit");
  const [expiry, setExpiry] = useState<Date | undefined>(undefined);
  const [expiryInput, setExpiryInput] = useState("");
  const [expiryFocused, setExpiryFocused] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importedCodes, setImportedCodes] = useState<string[] | null>(null);

  const handleDateSelect = (date: Date | undefined) => {
    setExpiry(date);
    if (date) {
      setExpiryInput(format(date, "yyyy-MM-dd"));
    } else {
      setExpiryInput("");
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setExpiryInput(value);
    
    // Simple date parsing check
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (dateRegex.test(value)) {
      const parsed = new Date(value);
      if (!isNaN(parsed.getTime())) {
        setExpiry(parsed);
      }
    } else if (value === "") {
      setExpiry(undefined);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) {
      toast.error("Please enter a batch name");
      return;
    }

    try {
      setIsLoading(true);
      await onGenerate({ 
        name, 
        quantity, 
        type, 
        expiry: expiry ? expiry.toISOString() : undefined 
      });
      toast.success("Batch generated successfully", {
        description: `Created ${quantity} keys for ${productTypeConfig[type].label}`,
      });
      onClose();
      // Reset form
      setName("");
      setQuantity(50);
      setType("starter_kit");
      setExpiry(undefined);
      setExpiryInput("");
    } catch (error) {
      toast.error("Failed to generate batch");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setImporting(true);
    try {
      const nameLower = file.name.toLowerCase();
      if (nameLower.endsWith('.csv') || nameLower.endsWith('.txt')) {
        const text = await file.text();
        const rows = text.split(/\r?\n/).map(r => r.trim()).filter(Boolean);
        // assume first column is code
        const codes = rows.map(r => r.split(/,|;|\t/)[0].replace(/^"|"$/g, '').trim());
        setImportedCodes(codes);
        toast.success(`Parsed ${codes.length} codes`);
      } else if (nameLower.endsWith('.xlsx') || nameLower.endsWith('.xls')) {
        // dynamic import xlsx to avoid SSR issues
        // @ts-ignore - dynamic import of optional dependency
        const xlsx = (await import('xlsx')) as any;
        const data = await file.arrayBuffer();
        const workbook = xlsx.read(data, { type: 'array' });
        const first = workbook.SheetNames[0];
        const sheet = workbook.Sheets[first];
        const json = xlsx.utils.sheet_to_json(sheet, { header: 1 }) as any[];
        const codes = json.flat().map((c) => String(c).trim()).filter(Boolean);
        setImportedCodes(codes);
        toast.success(`Parsed ${codes.length} codes from Excel`);
      } else {
        toast.error('Unsupported file type. Use CSV or Excel.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to parse file');
    } finally {
      setImporting(false);
    }
  };

  const handleApplyImport = async () => {
    if (!importedCodes || importedCodes.length === 0) {
      toast.error('No codes to import');
      return;
    }
    if (!onImport) {
      toast.error('Import handler not available');
      return;
    }
    setIsLoading(true);
    try {
      await onImport({ name, type, expiry: expiry ? expiry.toISOString() : undefined, codes: importedCodes });
      onClose();
      setImportedCodes(null);
      setName('');
      setQuantity(50);
      setType('starter_kit');
      setExpiry(undefined);
      setExpiryInput('');
    } catch (err) {
      toast.error('Import failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-200">
        <DialogHeader>
          <DialogTitle>Generate License Batch</DialogTitle>
          <DialogDescription>
            Create a new batch of license keys for printing.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="name">Batch Name</Label>
            <Input
              id="name"
              placeholder="e.g. Q3-2024 Retail Distribution"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-transparent border-input focus:bg-paper transition-all"
            />
          </div>

          <div className="space-y-2">
            <Label>Product Type</Label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(productTypeConfig).map(([key, config]) => (
                <div
                  key={key}
                  onClick={() => setType(key as LicenseKey["productType"])}
                  className={`
                    cursor-pointer rounded-lg border p-3 flex flex-col items-center gap-2 text-center transition-all
                    ${type === key 
                      ? "border-orchid-main bg-orchid-main/5 ring-1 ring-orchid-main" 
                      : "border-input hover:border-orchid-main/50 hover:bg-paper-dark"}
                  `}
                >
                  <config.icon className="h-6 w-6 text-orchid-main/80" />
                  <span className="text-xs font-medium">{config.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center">
              <Label className="text-sm font-medium">Quantity:</Label>
              <div className="flex-1 flex items-center gap-4 pl-6">
                <Slider
                  value={[quantity]}
                  onValueChange={(vals) => setQuantity(vals[0])}
                  min={1}
                  max={1000}
                  step={1}
                  className="flex-1"
                />
                <div className="flex items-center border border-input rounded-lg overflow-hidden h-9 w-30 bg-transparent focus-within:border-orchid-main focus-within:ring-1 focus-within:ring-orchid-main transition-all">
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={quantity}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val <= 1000) setQuantity(val);
                    }}
                    onBlur={() => {
                      if (quantity < 1) setQuantity(1);
                    }}
                    className="w-full text-sm font-medium text-ink focus:outline-none appearance-none bg-transparent [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none pl-3"
                  />
                  <div className="flex flex-col border-l border-input">
                    <button
                      type="button"
                      onClick={() => setQuantity(prev => Math.min(1000, prev + 1))}
                      className="flex-1 w-8 flex items-center justify-center border-b border-input text-muted-foreground hover:bg-orchid-main/5 hover:text-orchid-main transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                      className="flex-1 w-8 flex items-center justify-center text-muted-foreground hover:bg-orchid-main/5 hover:text-orchid-main transition-colors"
                    >
                      <Minus className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 flex flex-col">
            <Label htmlFor="expiry" className="mb-1">Expiration Date (Optional)</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="expiry"
                  placeholder="YYYY-MM-DD"
                  value={expiryInput}
                  onChange={handleInputChange}
                  onFocus={() => setExpiryFocused(true)}
                  onBlur={() => setExpiryFocused(false)}
                  className={cn(
                    "h-10 bg-transparent border-input transition-all duration-300 pr-10 text-ink",
                    expiryFocused ? "bg-orchid-main/5 border-orchid-main ring-1 ring-orchid-main" : ""
                  )}
                />
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "h-10 w-10 p-0 border-input bg-transparent hover:bg-muted transition-all duration-300"
                    )}
                  >
                    <CalendarIcon className="h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="single"
                    selected={expiry}
                    onSelect={handleDateSelect}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            {expiryInput && !expiry && (
              <p className="text-[10px] text-red-500 mt-1">Please enter a valid date (YYYY-MM-DD)</p>
            )}
          </div>

          {/* Import area */}
          <div className="space-y-2 mt-2">
            <Label className="mb-1">Import CSV / Excel</Label>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-3 cursor-pointer">
                  <div className="h-10 inline-flex items-center px-3 rounded-xl border border-input text-sm bg-transparent hover:bg-ink/4">
                    Choose file
                  </div>
                  <input
                    type="file"
                    accept=".csv,.txt,.xlsx,.xls"
                    onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>

                <div className="flex-1 min-w-0">
                  {!importing && !importedCodes && (
                    <div className="text-sm text-ink-light/60">No file chosen</div>
                  )}
                  {importing && <div className="text-sm text-ink">Parsing...</div>}
                  {importedCodes && (
                    <div className="text-sm text-ink-light/70">{importedCodes.length} codes ready</div>
                  )}
                </div>

                {importedCodes && (
                  <Button type="button" onClick={handleApplyImport} className="ml-auto h-10">
                    Import {importedCodes.length}
                  </Button>
                )}
              </div>
          </div>

          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" className="bg-orchid-main hover:bg-orchid-deep text-primary-foreground" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate Keys
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
