import { Schema, model } from "mongoose";

const promoCodeSchema = new Schema(
  {
    code:          { type: String, required: true, unique: true, uppercase: true },
    discountType:  { type: String, enum: ["percentage", "fixed"], required: true },
    discountValue: { type: Number, required: true },
    minOrderAmount:{ type: Number, default: 0 },
    maxDiscount:   { type: Number },
    usageLimit:    { type: Number, default: null },
    usedCount:     { type: Number, default: 0 },
    isActive:      { type: Boolean, default: true },
    expiryDate:    Date,
    createdBy:     { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export default model("PromoCode", promoCodeSchema);
