"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { removeFromWatchlist } from "@/lib/actions/watchlist.actions";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import AlertModal from "@/components/AlertModal";

type AlertModalState = {
  open: boolean;
  symbol: string;
  company: string;
  currentPrice?: number;
};

const WatchlistTable = ({ watchlist }: WatchlistTableProps) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [alertModal, setAlertModal] = useState<AlertModalState>({
    open: false,
    symbol: "",
    company: "",
  });

  const handleRemove = (symbol: string) => {
    startTransition(async () => {
      const res = await removeFromWatchlist(symbol);
      if (res.success) {
        toast.success(`${symbol} removed from watchlist`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Failed to remove");
      }
    });
  };

  const openAlertModal = (stock: StockWithData) => {
    setAlertModal({
      open: true,
      symbol: stock.symbol,
      company: stock.company,
      currentPrice: stock.currentPrice,
    });
  };

  return (
    <>
      <div className="overflow-x-auto rounded-xl border border-white/5">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-gray-500 text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-medium w-8"></th>
              <th className="text-left px-4 py-3 font-medium">Company</th>
              <th className="text-left px-4 py-3 font-medium">Symbol</th>
              <th className="text-right px-4 py-3 font-medium">Price</th>
              <th className="text-right px-4 py-3 font-medium">Change</th>
              <th className="text-right px-4 py-3 font-medium">Market Cap</th>
              <th className="text-right px-4 py-3 font-medium">P/E Ratio</th>
              <th className="text-right px-4 py-3 font-medium">Alert</th>
            </tr>
          </thead>
          <tbody>
            {watchlist.map((stock) => {
              const isPositive = (stock.changePercent ?? 0) >= 0;

              return (
                <tr
                  key={stock.symbol}
                  className="border-b border-white/5 hover:bg-white/[0.02] transition-colors last:border-0"
                >
                  {/* Star / remove */}
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleRemove(stock.symbol)}
                      disabled={isPending}
                      title="Remove from watchlist"
                      className="text-yellow-400 hover:text-yellow-200 transition-colors disabled:opacity-40"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="#FACC15"
                        className="w-4 h-4"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.385a.563.563 0 00-.182-.557L3.04 10.385a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345l2.125-5.111z"
                        />
                      </svg>
                    </button>
                  </td>

                  {/* Company */}
                  <td className="px-4 py-3">
                    <Link
                      href={`/stocks/${stock.symbol}`}
                      className="text-gray-200 hover:text-yellow-400 transition-colors font-medium truncate max-w-[160px] block"
                    >
                      {stock.company}
                    </Link>
                  </td>

                  {/* Symbol */}
                  <td className="px-4 py-3">
                    <Link href={`/stocks/${stock.symbol}`}>
                      <span className="text-gray-400 hover:text-yellow-400 transition-colors font-mono text-xs">
                        {stock.symbol}
                      </span>
                    </Link>
                  </td>

                  {/* Price */}
                  <td className="px-4 py-3 text-right text-gray-200 font-mono">
                    {stock.priceFormatted}
                  </td>

                  {/* Change */}
                  <td
                    className={`px-4 py-3 text-right font-mono font-medium ${
                      stock.changePercent == null
                        ? "text-gray-500"
                        : isPositive
                        ? "text-emerald-400"
                        : "text-red-400"
                    }`}
                  >
                    {stock.changeFormatted}
                  </td>

                  {/* Market Cap */}
                  <td className="px-4 py-3 text-right text-gray-400">
                    {stock.marketCap}
                  </td>

                  {/* P/E */}
                  <td className="px-4 py-3 text-right text-gray-400">
                    {stock.peRatio}
                  </td>

                  {/* Alert button */}
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => openAlertModal(stock)}
                      className="px-3 py-1 rounded text-xs font-medium bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 hover:bg-yellow-400/20 transition-colors"
                    >
                      Add Alert
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Alert creation modal */}
      <AlertModal
        open={alertModal.open}
        setOpen={(open) => setAlertModal((prev) => ({ ...prev, open }))}
        defaultSymbol={alertModal.symbol}
        defaultCompany={alertModal.company}
        defaultThreshold={alertModal.currentPrice}
        watchlistStocks={[]}
        onSuccess={() => router.refresh()}
      />
    </>
  );
};

export default WatchlistTable;
