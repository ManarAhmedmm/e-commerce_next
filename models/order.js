import { Schema, model } from "mongoose";

const statusHistorySchema = new Schema({
  status:    String,
  message:   String,
  timestamp: { type: Date, default: Date.now },
});

const orderSchema = new Schema(
  {
    user:       { type: Schema.Types.ObjectId, ref: "User" },
    guestEmail: String,

    orderNumber: { type: String, unique: true },

    items: [
      {
        product:  { type: Schema.Types.ObjectId, ref: "Product" },
        title:    String,
        image:    String,
        quantity: Number,
        price:    Number,
      },
    ],

    // ✅ FIX: added shippingAddress
    shippingAddress: {
      name:    String,
      street:  String,
      city:    String,
      country: String,
      zipCode: String,
      phone:   String,
    },

    totalPrice: Number,
    discount:   { type: Number, default: 0 },
    shippingCost: { type: Number, default: 0 },

    paymentMethod: {
      type: String,
      enum: ["card", "paypal", "cod", "wallet"],
    },

    // ✅ FIX: real Stripe fields
    isPaid:          { type: Boolean, default: false },
    paidAt:          Date,
    stripePaymentIntentId: String,
    stripeClientSecret:   String,

    status: {
      type: String,
      default: "pending",
      enum: ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"],
    },

    // ✅ FIX: status history tracking
    statusHistory: [statusHistorySchema],

    promoCode: String,
    trackingNumber: String,
  },
  { timestamps: true }
);

// Auto generate order number
orderSchema.pre("save", function (next) {
  if (!this.orderNumber) {
    this.orderNumber = "ORD-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
  }
  next();
});

export default model("Order", orderSchema);
