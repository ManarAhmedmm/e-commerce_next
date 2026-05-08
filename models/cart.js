import { Schema, model } from "mongoose";

const cartSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    items: [
      {
        product: {
          type: Schema.Types.ObjectId,
          ref: "Product",
        },
        quantity: {
          type: Number,
          default: 1,
        },
        price: Number,
      },
    ],

    totalPrice: {
      type: Number,
      default: 0,
    },
    status: {
  type: String,
  enum: ["pending", "paid", "failed"],
  default: "pending",
}
  },
  { timestamps: true }
);

export default model("Cart", cartSchema);