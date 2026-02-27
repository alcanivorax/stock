"use server";

import { connectToDatabase } from "@/database/mongoose";
import { AlertModel } from "@/database/models/alert.model";
import { auth } from "@/lib/better-auth/auth";
import { headers } from "next/headers";
import { fetchJSON } from "@/lib/actions/finnhub.actions";
import { revalidatePath } from "next/cache";

const FINNHUB_BASE_URL = "https://finnhub.io/api/v1";
const token = () =>
  process.env.FINNHUB_API_KEY ?? process.env.NEXT_PUBLIC_FINNHUB_API_KEY ?? "";

async function getCurrentUserId(): Promise<string | null> {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

// ─── create ──────────────────────────────────────────────────────────────────

export async function createAlert(data: {
  symbol: string;
  company: string;
  alertType: "upper" | "lower";
  threshold: number;
  frequency: "once" | "once_per_minute" | "once_per_hour" | "once_per_day";
}) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Not authenticated" };

  try {
    await connectToDatabase();
    const alert = await AlertModel.create({
      userId,
      ...data,
      symbol: data.symbol.toUpperCase(),
    });
    revalidatePath("/watchlist");
    return { success: true, id: String(alert._id) };
  } catch (err) {
    console.error("createAlert error:", err);
    return { success: false, error: "Failed to create alert" };
  }
}

// ─── update ──────────────────────────────────────────────────────────────────

export async function updateAlert(
  alertId: string,
  data: {
    alertType?: "upper" | "lower";
    threshold?: number;
    frequency?: "once" | "once_per_minute" | "once_per_hour" | "once_per_day";
    isActive?: boolean;
  }
) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Not authenticated" };

  try {
    await connectToDatabase();
    const updated = await AlertModel.findOneAndUpdate(
      { _id: alertId, userId },
      { $set: data },
      { new: true }
    );
    if (!updated) return { success: false, error: "Alert not found" };
    revalidatePath("/watchlist");
    return { success: true };
  } catch (err) {
    console.error("updateAlert error:", err);
    return { success: false, error: "Failed to update alert" };
  }
}

// ─── delete ──────────────────────────────────────────────────────────────────

export async function deleteAlert(alertId: string) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Not authenticated" };

  try {
    await connectToDatabase();
    await AlertModel.deleteOne({ _id: alertId, userId });
    revalidatePath("/watchlist");
    return { success: true };
  } catch (err) {
    console.error("deleteAlert error:", err);
    return { success: false, error: "Failed to delete alert" };
  }
}

// ─── get all alerts with live price ──────────────────────────────────────────

export async function getAlertsWithData(): Promise<Alert[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];

  try {
    await connectToDatabase();
    const alerts = await AlertModel.find({ userId, isActive: true }).lean();
    if (!alerts.length) return [];

    const t = token();

    // Deduplicate symbols for price fetches
    const uniqueSymbols = [...new Set(alerts.map((a) => a.symbol))];
    const priceMap: Record<string, { price: number; changePercent: number }> =
      {};

    await Promise.all(
      uniqueSymbols.map(async (sym) => {
        try {
          const q = await fetchJSON<QuoteData>(
            `${FINNHUB_BASE_URL}/quote?symbol=${sym}&token=${t}`
          );
          priceMap[sym] = { price: q.c ?? 0, changePercent: q.dp ?? 0 };
        } catch {
          priceMap[sym] = { price: 0, changePercent: 0 };
        }
      })
    );

    return alerts.map((a) => ({
      id: String(a._id),
      symbol: a.symbol,
      company: a.company,
      alertName: `Price ${
        a.alertType === "upper" ? ">" : "<"
      } $${a.threshold.toFixed(2)}`,
      currentPrice: priceMap[a.symbol]?.price ?? 0,
      alertType: a.alertType,
      threshold: a.threshold,
      changePercent: priceMap[a.symbol]?.changePercent,
      frequency: a.frequency,
    }));
  } catch (err) {
    console.error("getAlertsWithData error:", err);
    return [];
  }
}

// ─── get all active alerts (used by Inngest - no auth needed) ────────────────

export async function getAllActiveAlerts() {
  try {
    await connectToDatabase();
    return await AlertModel.find({ isActive: true }).lean();
  } catch (err) {
    console.error("getAllActiveAlerts error:", err);
    return [];
  }
}

// ─── mark alert as triggered ─────────────────────────────────────────────────

export async function markAlertTriggered(alertId: string) {
  try {
    await connectToDatabase();
    await AlertModel.findByIdAndUpdate(alertId, {
      $set: { lastTriggeredAt: new Date() },
    });
  } catch (err) {
    console.error("markAlertTriggered error:", err);
  }
}
