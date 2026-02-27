"use client";

import { useState, useTransition, useEffect } from "react";
import { createAlert, updateAlert } from "@/lib/actions/alert.actions";
import { toast } from "sonner";

type Frequency = "once" | "once_per_minute" | "once_per_hour" | "once_per_day";

type AlertModalProps = {
  open: boolean;
  setOpen: (open: boolean) => void;
  // Pre-filled when editing
  alertId?: string;
  // Pre-filled when opening from a specific stock row
  defaultSymbol?: string;
  defaultCompany?: string;
  // Pre-filled when editing existing alert
  defaultAlertType?: "upper" | "lower";
  defaultThreshold?: number;
  defaultFrequency?: Frequency;
  // Available stocks (from watchlist) for the symbol picker
  watchlistStocks?: {
    symbol: string;
    company: string;
    currentPrice?: number;
  }[];
  onSuccess?: () => void;
};

const FREQUENCY_OPTIONS: { value: Frequency; label: string }[] = [
  { value: "once_per_minute", label: "Once per minute" },
  { value: "once_per_hour", label: "Once per hour" },
  { value: "once_per_day", label: "Once per day" },
  { value: "once", label: "Only once (then deactivate)" },
];

export default function AlertModal({
  open,
  setOpen,
  alertId,
  defaultSymbol = "",
  defaultCompany = "",
  defaultAlertType = "upper",
  defaultThreshold,
  defaultFrequency = "once_per_day",
  watchlistStocks = [],
  onSuccess,
}: AlertModalProps) {
  const isEditing = Boolean(alertId);
  const [isPending, startTransition] = useTransition();

  const [symbol, setSymbol] = useState(defaultSymbol);
  const [company, setCompany] = useState(defaultCompany);
  const [alertType, setAlertType] = useState<"upper" | "lower">(
    defaultAlertType
  );
  const [threshold, setThreshold] = useState(
    defaultThreshold?.toString() ?? ""
  );
  const [frequency, setFrequency] = useState<Frequency>(defaultFrequency);

  // Reset state when modal opens with new defaults
  useEffect(() => {
    if (open) {
      setSymbol(defaultSymbol);
      setCompany(defaultCompany);
      setAlertType(defaultAlertType);
      setThreshold(defaultThreshold?.toString() ?? "");
      setFrequency(defaultFrequency);
    }
  }, [
    open,
    defaultSymbol,
    defaultCompany,
    defaultAlertType,
    defaultThreshold,
    defaultFrequency,
  ]);

  const selectedStock = watchlistStocks.find((s) => s.symbol === symbol);

  const handleSubmit = () => {
    const parsed = parseFloat(threshold);
    if (!symbol) return toast.error("Please select a stock");
    if (isNaN(parsed) || parsed <= 0)
      return toast.error("Enter a valid price threshold");

    startTransition(async () => {
      let res;
      if (isEditing && alertId) {
        res = await updateAlert(alertId, {
          alertType,
          threshold: parsed,
          frequency,
        });
      } else {
        res = await createAlert({
          symbol,
          company,
          alertType,
          threshold: parsed,
          frequency,
        });
      }

      if (res.success) {
        toast.success(
          isEditing ? "Alert updated" : `Alert created for ${symbol}`
        );
        setOpen(false);
        onSuccess?.();
      } else {
        toast.error(res.error ?? "Something went wrong");
      }
    });
  };

  if (!open) return null;

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="w-full max-w-md bg-[#111] border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/5">
          <h2 className="text-gray-100 text-lg font-semibold">
            {isEditing ? "Edit Alert" : "Create Alert"}
          </h2>
          <button
            onClick={() => setOpen(false)}
            className="text-gray-500 hover:text-gray-300 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-5 h-5"
            >
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 flex flex-col gap-5">
          {/* Stock selector (hidden when pre-filled from a row) */}
          {!isEditing && watchlistStocks.length > 0 && (
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-2">
                Stock
              </label>
              <select
                value={symbol}
                onChange={(e) => {
                  const s = watchlistStocks.find(
                    (x) => x.symbol === e.target.value
                  );
                  setSymbol(e.target.value);
                  setCompany(s?.company ?? "");
                  if (s?.currentPrice && !threshold) {
                    setThreshold(s.currentPrice.toFixed(2));
                  }
                }}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-yellow-400/50 transition-colors"
              >
                <option value="" disabled>
                  Select a stock
                </option>
                {watchlistStocks.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} — {s.company}
                  </option>
                ))}
              </select>
              {selectedStock?.currentPrice != null && (
                <p className="text-xs text-gray-600 mt-1">
                  Current price:{" "}
                  <span className="text-gray-400 font-mono">
                    ${selectedStock.currentPrice.toFixed(2)}
                  </span>
                </p>
              )}
            </div>
          )}

          {/* When pre-filled, just show the symbol */}
          {(isEditing || (!isEditing && !watchlistStocks.length)) && symbol && (
            <div className="flex items-center gap-3 bg-white/5 rounded-lg px-4 py-3 border border-white/10">
              <span className="text-yellow-400 font-mono font-bold text-sm">
                {symbol}
              </span>
              <span className="text-gray-400 text-sm">{company}</span>
            </div>
          )}

          {/* Alert type toggle */}
          <div>
            <label className="block text-xs text-gray-500 uppercase tracking-wider mb-2">
              Alert Type
            </label>
            <div className="flex rounded-lg overflow-hidden border border-white/10">
              <button
                type="button"
                onClick={() => setAlertType("upper")}
                className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                  alertType === "upper"
                    ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                    : "bg-white/5 text-gray-500 hover:text-gray-300"
                }`}
              >
                ↑ Price Above
              </button>
              <button
                type="button"
                onClick={() => setAlertType("lower")}
                className={`flex-1 py-2.5 text-sm font-medium transition-colors border-l border-white/10 ${
                  alertType === "lower"
                    ? "bg-red-500/20 text-red-400 border-red-500/30"
                    : "bg-white/5 text-gray-500 hover:text-gray-300"
                }`}
              >
                ↓ Price Below
              </button>
            </div>
          </div>

          {/* Threshold */}
          <div>
            <label className="block text-xs text-gray-500 uppercase tracking-wider mb-2">
              Price Threshold (USD)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                $
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white/5 border border-white/10 rounded-lg pl-7 pr-4 py-2.5 text-sm text-gray-200 font-mono focus:outline-none focus:border-yellow-400/50 transition-colors placeholder:text-gray-700"
              />
            </div>
          </div>

          {/* Frequency */}
          <div>
            <label className="block text-xs text-gray-500 uppercase tracking-wider mb-2">
              Notify Me
            </label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as Frequency)}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-yellow-400/50 transition-colors"
            >
              {FREQUENCY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-white/5">
          <button
            onClick={() => setOpen(false)}
            className="flex-1 py-2.5 rounded-lg text-sm font-medium bg-white/5 text-gray-400 hover:bg-white/10 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isPending}
            className="flex-1 py-2.5 rounded-lg text-sm font-semibold bg-yellow-400 text-gray-900 hover:bg-yellow-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending
              ? "Saving..."
              : isEditing
              ? "Save Changes"
              : "Create Alert"}
          </button>
        </div>
      </div>
    </div>
  );
}
