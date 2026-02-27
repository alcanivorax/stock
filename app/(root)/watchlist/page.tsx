import { getWatchlistWithData } from "@/lib/actions/watchlist.actions";
import { getAlertsWithData } from "@/lib/actions/alert.actions";
import WatchlistTable from "@/components/WatchlistTable";
import AlertsPanel from "@/components/AlertsPanel";
import AlertModal from "@/components/AlertModal";
import Link from "next/link";
import CreateAlertButton from "@/components/CreateAlertButton";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const [watchlist, alerts] = await Promise.all([
    getWatchlistWithData(),
    getAlertsWithData(),
  ]);

  const watchlistStocks = watchlist.map((s) => ({
    symbol: s.symbol,
    company: s.company,
    currentPrice: s.currentPrice,
  }));

  return (
    <div className="flex flex-col xl:flex-row gap-6 min-h-[80vh]">
      {/* ── Left: Watchlist table ── */}
      <section className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold text-gray-100">Watchlist</h1>
          <Link
            href="/"
            className="px-4 py-2 rounded-md text-sm font-semibold bg-yellow-400 text-gray-900 hover:bg-yellow-300 transition-colors"
          >
            + Add Stock
          </Link>
        </div>

        {watchlist.length === 0 ? (
          <EmptyWatchlist />
        ) : (
          <WatchlistTable watchlist={watchlist} />
        )}
      </section>

      {/* ── Right: Alerts panel ── */}
      <section className="w-full xl:w-80 shrink-0">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-semibold text-gray-100">Alerts</h2>
          {/* Client button that opens modal with full watchlist for symbol picker */}
          <CreateAlertButton watchlistStocks={watchlistStocks} />
        </div>
        <AlertsPanel alerts={alerts as any} watchlistStocks={watchlistStocks} />
      </section>
    </div>
  );
}

function EmptyWatchlist() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#FACC15"
        strokeWidth="1.5"
        className="w-16 h-16 mb-4 opacity-40"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.385a.563.563 0 00-.182-.557L3.04 10.385a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345l2.125-5.111z"
        />
      </svg>
      <p className="text-gray-400 text-lg mb-2">Your watchlist is empty</p>
      <p className="text-gray-600 text-sm mb-6">
        Search for stocks and add them to track here
      </p>
      <Link
        href="/"
        className="px-5 py-2 rounded-md text-sm font-semibold bg-yellow-400 text-gray-900 hover:bg-yellow-300 transition-colors"
      >
        Search Stocks
      </Link>
    </div>
  );
}
