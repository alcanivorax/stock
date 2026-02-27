import { Schema, model, models, type Document, type Model } from "mongoose";

export interface AlertItem extends Document {
  userId: string;
  symbol: string;
  company: string;
  alertType: "upper" | "lower";
  threshold: number;
  frequency: "once" | "once_per_minute" | "once_per_hour" | "once_per_day";
  isActive: boolean;
  lastTriggeredAt?: Date;
  createdAt: Date;
}

const AlertSchema = new Schema<AlertItem>(
  {
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    company: { type: String, required: true, trim: true },
    alertType: { type: String, required: true, enum: ["upper", "lower"] },
    threshold: { type: Number, required: true },
    frequency: {
      type: String,
      required: true,
      enum: ["once", "once_per_minute", "once_per_hour", "once_per_day"],
      default: "once_per_day",
    },
    isActive: { type: Boolean, default: true },
    lastTriggeredAt: { type: Date },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

AlertSchema.index({ userId: 1, symbol: 1 });

export const AlertModel: Model<AlertItem> =
  (models?.Alert as Model<AlertItem>) || model<AlertItem>("Alert", AlertSchema);
