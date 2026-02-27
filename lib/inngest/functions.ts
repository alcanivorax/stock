import { inngest } from "@/lib/inngest/client";
import {
  NEWS_SUMMARY_EMAIL_PROMPT,
  PERSONALIZED_WELCOME_EMAIL_PROMPT,
} from "@/lib/inngest/prompts";
import { sendNewsSummaryEmail, sendWelcomeEmail } from "@/lib/nodemailer";
import { getAllUsersForNewsEmail } from "@/lib/actions/user.actions";
import { getWatchlistSymbolsByEmail } from "@/lib/actions/watchlist.actions";
import { getNews } from "@/lib/actions/finnhub.actions";
import { getFormattedTodayDate } from "@/lib/utils";
import {
  getAllActiveAlerts,
  markAlertTriggered,
} from "@/lib/actions/alert.actions";
import { sendAlertEmail } from "@/lib/nodemailer";
// functions.ts — add this import
import { connectToDatabase } from "@/database/mongoose"; // or wherever it lives
import { ObjectId } from "mongodb";

export const sendSignUpEmail = inngest.createFunction(
  { id: "sign-up-email" },
  { event: "app/user.created" },
  async ({ event, step }) => {
    const userProfile = `
            - Country: ${event.data.country}
            - Investment goals: ${event.data.investmentGoals}
            - Risk tolerance: ${event.data.riskTolerance}
            - Preferred industry: ${event.data.preferredIndustry}
        `;

    const prompt = PERSONALIZED_WELCOME_EMAIL_PROMPT.replace(
      "{{userProfile}}",
      userProfile
    );

    const response = await step.ai.infer("generate-welcome-intro", {
      model: step.ai.models.gemini({ model: "gemini-2.5-flash-lite" }),
      body: {
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
      },
    });

    await step.run("send-welcome-email", async () => {
      const part = response.candidates?.[0]?.content?.parts?.[0];
      const introText =
        (part && "text" in part ? part.text : null) ||
        "Thanks for joining Signalist. You now have the tools to track markets and make smarter moves.";

      const {
        data: { email, name },
      } = event;

      return await sendWelcomeEmail({ email, name, intro: introText });
    });

    return {
      success: true,
      message: "Welcome email sent successfully",
    };
  }
);

export const sendDailyNewsSummary = inngest.createFunction(
  { id: "daily-news-summary" },
  [{ event: "app/send.daily.news" }, { cron: "0 12 * * *" }],
  async ({ step }) => {
    // Step #1: Get all users for news delivery
    const users = await step.run("get-all-users", getAllUsersForNewsEmail);

    if (!users || users.length === 0)
      return { success: false, message: "No users found for news email" };

    // Step #2: For each user, get watchlist symbols -> fetch news (fallback to general)
    const results = await step.run("fetch-user-news", async () => {
      const perUser: Array<{
        user: UserForNewsEmail;
        articles: MarketNewsArticle[];
      }> = [];
      for (const user of users as UserForNewsEmail[]) {
        try {
          const symbols = await getWatchlistSymbolsByEmail(user.email);
          let articles = await getNews(symbols);
          // Enforce max 6 articles per user
          articles = (articles || []).slice(0, 6);
          // If still empty, fallback to general
          if (!articles || articles.length === 0) {
            articles = await getNews();
            articles = (articles || []).slice(0, 6);
          }
          perUser.push({ user, articles });
        } catch (e) {
          console.error("daily-news: error preparing user news", user.email, e);
          perUser.push({ user, articles: [] });
        }
      }
      return perUser;
    });

    // Step #3: (placeholder) Summarize news via AI
    const userNewsSummaries: {
      user: UserForNewsEmail;
      newsContent: string | null;
    }[] = [];

    for (const { user, articles } of results) {
      try {
        const prompt = NEWS_SUMMARY_EMAIL_PROMPT.replace(
          "{{newsData}}",
          JSON.stringify(articles, null, 2)
        );

        const response = await step.ai.infer(`summarize-news-${user.email}`, {
          model: step.ai.models.gemini({ model: "gemini-2.5-flash-lite" }),
          body: {
            contents: [{ role: "user", parts: [{ text: prompt }] }],
          },
        });

        const part = response.candidates?.[0]?.content?.parts?.[0];
        const newsContent =
          (part && "text" in part ? part.text : null) || "No market news.";

        userNewsSummaries.push({ user, newsContent });
      } catch (e) {
        console.error("Failed to summarize news for : ", user.email);
        userNewsSummaries.push({ user, newsContent: null });
      }
    }

    // Step #4: (placeholder) Send the emails
    await step.run("send-news-emails", async () => {
      await Promise.all(
        userNewsSummaries.map(async ({ user, newsContent }) => {
          if (!newsContent) return false;

          return await sendNewsSummaryEmail({
            email: user.email,
            date: getFormattedTodayDate(),
            newsContent,
          });
        })
      );
    });

    return {
      success: true,
      message: "Daily news summary emails sent successfully",
    };
  }
);

// ─── Add this to lib/inngest/functions.ts ────────────────────────────────────
// Also add these imports at the top of functions.ts:

export const checkPriceAlerts = inngest.createFunction(
  { id: "check-price-alerts" },
  // Runs every 15 minutes
  [{ event: "app/alerts.check" }, { cron: "*/15 * * * *" }],
  async ({ step }) => {
    // Step 1: Load all active alerts + look up user emails
    const alertsWithUsers = await step.run("load-active-alerts", async () => {
      const mongoose = await connectToDatabase();
      const db = mongoose.connection.db;
      if (!db) return [];

      const alerts = await getAllActiveAlerts();
      if (!alerts.length) return [];

      // Attach user email to each alert
      const userIds = [...new Set(alerts.map((a) => a.userId))];
      const users = await db
        .collection("user")
        .find(
          { _id: { $in: userIds.map((id) => new ObjectId(id)) } }, // ← _id + ObjectId
          { projection: { _id: 1, email: 1 } }
        )
        .toArray();

      const emailMap: Record<string, string> = {};
      for (const u of users) {
        if (u._id && u.email) emailMap[String(u._id)] = u.email; // ← String(_id)
      }
      return alerts.map((a) => ({
        id: String(a._id),
        userId: a.userId,
        email: emailMap[a.userId] ?? null,
        symbol: a.symbol,
        company: a.company,
        alertType: a.alertType as "upper" | "lower",
        threshold: a.threshold,
        frequency: a.frequency as string,
        lastTriggeredAt: a.lastTriggeredAt ?? null,
      }));
    });

    if (!alertsWithUsers.length) return { success: true, triggered: 0 };

    // Step 2: Fetch current prices for unique symbols
    const prices = await step.run("fetch-current-prices", async () => {
      const token =
        process.env.FINNHUB_API_KEY ??
        process.env.NEXT_PUBLIC_FINNHUB_API_KEY ??
        "";
      const uniqueSymbols = [...new Set(alertsWithUsers.map((a) => a.symbol))];

      const map: Record<string, number> = {};
      await Promise.all(
        uniqueSymbols.map(async (sym) => {
          try {
            const res = await fetch(
              `https://finnhub.io/api/v1/quote?symbol=${sym}&token=${token}`,
              { cache: "no-store" }
            );
            const data = await res.json();
            map[sym] = data?.c ?? 0;
          } catch {
            map[sym] = 0;
          }
        })
      );
      return map;
    });

    // Step 3: Check each alert and fire emails for triggered ones
    let triggered = 0;

    for (const alert of alertsWithUsers) {
      if (!alert.email) continue;

      const currentPrice = prices[alert.symbol] ?? 0;
      if (currentPrice === 0) continue;

      const isTriggered =
        alert.alertType === "upper"
          ? currentPrice >= alert.threshold
          : currentPrice <= alert.threshold;

      if (!isTriggered) continue;

      // Respect frequency — check how long ago it last fired
      const now = Date.now();
      const last = alert.lastTriggeredAt
        ? new Date(alert.lastTriggeredAt).getTime()
        : 0;
      const elapsed = now - last;

      const frequencyMs: Record<string, number> = {
        once: Infinity, // fire once, then deactivate
        once_per_minute: 60_000,
        once_per_hour: 3_600_000,
        once_per_day: 86_400_000,
      };

      const minElapsed = frequencyMs[alert.frequency] ?? 86_400_000;
      if (elapsed < minElapsed) continue;

      // Fire the alert email
      await step.run(`send-alert-${alert.id}`, async () => {
        await sendAlertEmail({
          email: alert.email!,
          symbol: alert.symbol,
          company: alert.company,
          alertType: alert.alertType,
          threshold: alert.threshold,
          currentPrice,
        });

        await markAlertTriggered(alert.id);

        // If frequency is "once", deactivate the alert
        if (alert.frequency === "once") {
          const { updateAlert } = await import("@/lib/actions/alert.actions");
          await updateAlert(alert.id, { isActive: false });
        }
      });

      triggered++;
    }

    return { success: true, triggered };
  }
);

// ─── Also register it in app/api/inngest/route.ts ────────────────────────────
// import { checkPriceAlerts } from '@/lib/inngest/functions';
// serve({ client: inngest, functions: [...existingFunctions, checkPriceAlerts] })
