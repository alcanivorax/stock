"use server";

import { connectToDatabase } from "@/database/mongoose";
import { Watchlist } from "@/database/models/watchlist.model";
import { auth } from "@/lib/better-auth/auth";
import { headers } from "next/headers";
import { fetchJSON } from "@/lib/actions/finnhub.actions";
import { revalidatePath } from "next/cache";

const FINNHUB_BASE_URL = "https://finnhub.io/api/v1";
const token = () =>
  process.env.FINNHUB_API_KEY ?? process.env.NEXT_PUBLIC_FINNHUB_API_KEY ?? "";

// ─── helpers ────────────────────────────────────────────────────────────────

async function getCurrentUserId(): Promise<string | null> {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

function formatMarketCap(mc?: number): string {
  if (!mc) return "N/A";
  // Finnhub returns market cap in millions
  const val = mc * 1_000_000;
  if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  return `$${val.toFixed(0)}`;
}

// ─── add to watchlist ────────────────────────────────────────────────────────

export async function addToWatchlist(symbol: string, company: string) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Not authenticated" };

  try {
    await connectToDatabase();
    await Watchlist.create({ userId, symbol: symbol.toUpperCase(), company });
    revalidatePath("/watchlist");
    return { success: true };
  } catch (err: any) {
    // Duplicate key = already in watchlist
    if (err?.code === 11000)
      return { success: false, error: "Already in watchlist" };
    console.error("addToWatchlist error:", err);
    return { success: false, error: "Failed to add to watchlist" };
  }
}

// ─── remove from watchlist ───────────────────────────────────────────────────

export async function removeFromWatchlist(symbol: string) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Not authenticated" };

  try {
    await connectToDatabase();
    await Watchlist.deleteOne({ userId, symbol: symbol.toUpperCase() });
    revalidatePath("/watchlist");
    return { success: true };
  } catch (err) {
    console.error("removeFromWatchlist error:", err);
    return { success: false, error: "Failed to remove from watchlist" };
  }
}

// ─── get watchlist symbols only ──────────────────────────────────────────────

export async function getWatchlistSymbols(): Promise<string[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];

  try {
    await connectToDatabase();
    const items = await Watchlist.find({ userId }, { symbol: 1 }).lean();
    return items.map((i) => String(i.symbol));
  } catch (err) {
    console.error("getWatchlistSymbols error:", err);
    return [];
  }
}

// ─── get full watchlist with live Finnhub data ───────────────────────────────

export async function getWatchlistWithData(): Promise<StockWithData[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];

  try {
    await connectToDatabase();
    const items = await Watchlist.find({ userId }).lean();
    if (!items.length) return [];

    const t = token();

    const enriched = await Promise.all(
      items.map(async (item) => {
        const sym = item.symbol;

        try {
          const [quote, profile, financials] = await Promise.allSettled([
            fetchJSON<QuoteData>(
              `${FINNHUB_BASE_URL}/quote?symbol=${sym}&token=${t}`
            ),
            fetchJSON<ProfileData>(
              `${FINNHUB_BASE_URL}/stock/profile2?symbol=${sym}&token=${t}`,
              3600
            ),
            fetchJSON<FinancialsData>(
              `${FINNHUB_BASE_URL}/stock/metric?symbol=${sym}&metric=all&token=${t}`,
              3600
            ),
          ]);

          const q = quote.status === "fulfilled" ? quote.value : {};
          const p = profile.status === "fulfilled" ? profile.value : {};
          const f = financials.status === "fulfilled" ? financials.value : {};

          const currentPrice = q.c ?? undefined;
          const changePercent = q.dp ?? undefined;
          const peRatio =
            f.metric?.["peBasicExclExtraTTM"] ??
            f.metric?.["peTTM"] ??
            undefined;

          return {
            userId: item.userId,
            symbol: sym,
            company: item.company || p.name || sym,
            addedAt: item.addedAt,
            currentPrice,
            changePercent,
            priceFormatted:
              currentPrice != null ? `$${currentPrice.toFixed(2)}` : "N/A",
            changeFormatted:
              changePercent != null
                ? `${changePercent >= 0 ? "+" : ""}${changePercent.toFixed(2)}%`
                : "N/A",
            marketCap: formatMarketCap(p.marketCapitalization),
            peRatio: peRatio != null ? peRatio.toFixed(1) : "N/A",
          } satisfies StockWithData;
        } catch {
          return {
            userId: item.userId,
            symbol: sym,
            company: item.company,
            addedAt: item.addedAt,
            priceFormatted: "N/A",
            changeFormatted: "N/A",
            marketCap: "N/A",
            peRatio: "N/A",
          } satisfies StockWithData;
        }
      })
    );

    return enriched;
  } catch (err) {
    console.error("getWatchlistWithData error:", err);
    return [];
  }
}

// ─── check if a single symbol is in the user's watchlist ─────────────────────

export async function isSymbolInWatchlist(symbol: string): Promise<boolean> {
  const userId = await getCurrentUserId();
  if (!userId) return false;

  try {
    await connectToDatabase();
    const exists = await Watchlist.exists({
      userId,
      symbol: symbol.toUpperCase(),
    });
    return Boolean(exists);
  } catch {
    return false;
  }
}

// ─── get watchlist symbols by email (keep for backward compat) ───────────────

export async function getWatchlistSymbolsByEmail(
  email: string
): Promise<string[]> {
  if (!email) return [];

  try {
    const mongoose = await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB connection not found");

    const user = await db
      .collection("user")
      .findOne<{ _id?: unknown; id?: string; email?: string }>({ email });
    if (!user) return [];

    const userId = (user.id as string) || String(user._id || "");
    if (!userId) return [];

    const items = await Watchlist.find({ userId }, { symbol: 1 }).lean();
    return items.map((i) => String(i.symbol));
  } catch (err) {
    console.error("getWatchlistSymbolsByEmail error:", err);
    return [];
  }
}
