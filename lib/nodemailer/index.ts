import nodemailer from "nodemailer";
import {
  WELCOME_EMAIL_TEMPLATE,
  NEWS_SUMMARY_EMAIL_TEMPLATE,
  ALERT_EMAIL_TEMPLATE,
} from "@/lib/nodemailer/templates";

export const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.NODEMAILER_EMAIL!,
    pass: process.env.NODEMAILER_PASSWORD!,
  },
});

export const sendWelcomeEmail = async ({
  email,
  name,
  intro,
}: WelcomeEmailData) => {
  const htmlTemplate = WELCOME_EMAIL_TEMPLATE.replace("{{name}}", name).replace(
    "{{intro}}",
    intro
  );

  const mailOptions = {
    from: `"Signalist" <${process.env.NODEMAILER_EMAIL}>`,
    to: email,
    subject: `Welcome to Signalist - your stock market toolkit is ready!`,
    text: "Thanks for joining Signalist",
    html: htmlTemplate,
  };

  await transporter.sendMail(mailOptions);
};

export const sendNewsSummaryEmail = async ({
  email,
  date,
  newsContent,
}: {
  email: string;
  date: string;
  newsContent: string;
}): Promise<void> => {
  const htmlTemplate = NEWS_SUMMARY_EMAIL_TEMPLATE.replace(
    "{{date}}",
    date
  ).replace("{{newsContent}}", newsContent);

  const mailOptions = {
    from: `"Signalist" <${process.env.NODEMAILER_EMAIL}>`,
    to: email,
    subject: `📈 Market News Summary Today - ${date}`,
    text: `Today's market news summary from Signalist`,
    html: htmlTemplate,
  };

  await transporter.sendMail(mailOptions);
};

export const sendAlertEmail = async ({
  email,
  symbol,
  company,
  alertType,
  threshold,
  currentPrice,
}: {
  email: string;
  symbol: string;
  company: string;
  alertType: "upper" | "lower";
  threshold: number;
  currentPrice: number;
}): Promise<void> => {
  const direction = alertType === "upper" ? "above" : "below";
  const directionColor = alertType === "upper" ? "#10b981" : "#ef4444";
  const subject = `🔔 ${symbol} is ${direction} $${threshold.toFixed(2)}`;

  const html = ALERT_EMAIL_TEMPLATE.replace(/\{\{symbol\}\}/g, symbol)
    .replace(/\{\{company\}\}/g, company)
    .replace(/\{\{direction\}\}/g, direction)
    .replace(/\{\{directionColor\}\}/g, directionColor)
    .replace(/\{\{threshold\}\}/g, `$${threshold.toFixed(2)}`)
    .replace(/\{\{currentPrice\}\}/g, `$${currentPrice.toFixed(2)}`);

  await transporter.sendMail({
    from: `"Signalist" <${process.env.NODEMAILER_EMAIL}>`,
    to: email,
    subject,
    text: `${symbol} (${company}) is now ${direction} your alert threshold of $${threshold.toFixed(
      2
    )}. Current price: $${currentPrice.toFixed(2)}`,
    html,
  });
};
