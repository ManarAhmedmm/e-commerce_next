import { Schema, model } from "mongoose";

// ✅ FIX: Added reviews & rating sub-schema
const reviewSchema = new Schema(
  {
    user:    { type: Schema.Types.ObjectId, ref: "User", required: true },
    name:    String,
    rating:  { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
  },
  { timestamps: true }
);

const productSchema = new Schema(
  {
    title:       { type: String, required: true, minlength: 3 },
    description: { type: String, required: true },
    price:       { type: Number, required: true, min: 0 },
    stock:       { type: Number, default: 0 },

    // ✅ FIX: was String, now ObjectId ref
    category: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    image:    { type: String },
    discount: { type: Number, default: 0 },   // percentage e.g. 10 = 10%
    finalPrice: { type: Number },              // calculated

    // Reviews
    reviews:    [reviewSchema],
    rating:     { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },

    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    isActive:  { type: Boolean, default: true },
    soldCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Auto-calculate finalPrice before save
productSchema.pre("save", function (next) {
  if (this.discount > 0) {
    this.finalPrice = Math.round(this.price * (1 - this.discount / 100) * 100) / 100;
  } else {
    this.finalPrice = this.price;
  }
  next();
});

// Text index for search
productSchema.index({ title: "text", description: "text" });
productSchema.index({ category: 1, price: 1, rating: -1 });

export default model("Product", productSchema);
