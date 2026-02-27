"use client";

import { useState, useTransition } from "react";
import { deleteAlert } from "@/lib/actions/alert.actions";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import AlertModal from "@/components/AlertModal";

type Frequency = "once" | "once_per_minute" | "once_per_hour" | "once_per_day";

const FREQUENCY_LABELS: Record<string, string> = {
  once: "Once only",
  once_per_minute: "Once per minute",
  once_per_hour: "Once per hour",
  once_per_day: "Once per day",
};

type AlertWithFrequency = Alert & { frequency?: Frequency };

type AlertsPanelProps = {
  alerts: AlertWithFrequency[];
  watchlistStocks: { symbol: string; company: string; currentPrice?: number }[];
};

export default function AlertsPanel({
  alerts,
  watchlistStocks,
}: AlertsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAlert, setEditingAlert] = useState<AlertWithFrequency | null>(
    null
  );

  const handleDelete = (alertId: string, symbol: string) => {
    startTransition(async () => {
      const res = await deleteAlert(alertId);
      if (res.success) {
        toast.success(`Alert for ${symbol} deleted`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Failed to delete alert");
      }
    });
  };

  const handleEditOpen = (alert: AlertWithFrequency) => {
    setEditingAlert(alert);
    setModalOpen(true);
  };

  const handleModalClose = (open: boolean) => {
    setModalOpen(open);
    if (!open) setEditingAlert(null);
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        {alerts.length === 0 ? (
          <div className="rounded-xl border border-white/5 p-6 text-center text-gray-600 text-sm">
            No alerts yet.
          </div>
        ) : (
          alerts.map((alert) => {
            const isPositive = (alert.changePercent ?? 0) >= 0;

            return (
              <div
                key={alert.id}
                className="rounded-xl border border-white/5 bg-white/[0.02] p-4 hover:bg-white/[0.04] transition-colors"
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-gray-200 font-medium text-sm truncate max-w-[140px]">
                      {alert.company}
                    </p>
                    <p className="text-gray-500 text-xs font-mono mt-0.5">
                      {alert.symbol}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-gray-200 text-sm font-mono font-medium">
                      {alert.currentPrice > 0
                        ? `$${alert.currentPrice.toFixed(2)}`
                        : "N/A"}
                    </p>
                    <p
                      className={`text-xs font-mono font-medium ${
                        alert.changePercent == null
                          ? "text-gray-500"
                          : isPositive
                          ? "text-emerald-400"
                          : "text-red-400"
                      }`}
                    >
                      {alert.changePercent != null
                        ? `${
                            isPositive ? "+" : ""
                          }${alert.changePercent.toFixed(2)}%`
                        : "N/A"}
                    </p>
                  </div>
                </div>

                {/* Alert row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-gray-500 text-xs shrink-0">
                      Alert:
                    </span>
                    <span
                      className={`text-xs font-medium font-mono ${
                        alert.alertType === "upper"
                          ? "text-emerald-400"
                          : "text-red-400"
                      }`}
                    >
                      {alert.alertName}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded text-xs bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 whitespace-nowrap">
                      {FREQUENCY_LABELS[alert.frequency ?? "once_per_day"] ??
                        alert.frequency}
                    </span>

                    {/* Edit */}
                    <button
                      onClick={() => handleEditOpen(alert)}
                      className="text-gray-500 hover:text-gray-300 transition-colors"
                      title="Edit alert"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="w-3.5 h-3.5"
                      >
                        <path d="M5.433 13.917l1.262-3.155A4 4 0 017.58 9.42l6.92-6.918a2.121 2.121 0 013 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 01-.65-.65z" />
                        <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0010 3H4.75A2.75 2.75 0 002 5.75v9.5A2.75 2.75 0 004.75 18h9.5A2.75 2.75 0 0017 15.25V10a.75.75 0 00-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5z" />
                      </svg>
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => handleDelete(alert.id, alert.symbol)}
                      disabled={isPending}
                      className="text-gray-500 hover:text-red-400 transition-colors disabled:opacity-40"
                      title="Delete alert"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="w-3.5 h-3.5"
                      >
                        <path
                          fillRule="evenodd"
                          d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal */}
      <AlertModal
        open={modalOpen}
        setOpen={handleModalClose}
        alertId={editingAlert?.id}
        defaultSymbol={editingAlert?.symbol ?? ""}
        defaultCompany={editingAlert?.company ?? ""}
        defaultAlertType={editingAlert?.alertType ?? "upper"}
        defaultThreshold={editingAlert?.threshold}
        defaultFrequency={editingAlert?.frequency ?? "once_per_day"}
        watchlistStocks={watchlistStocks}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
