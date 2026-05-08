import { Schema, model } from "mongoose";
import bcrypt from "bcryptjs";

const addressSchema = new Schema({
  label:   { type: String, default: "Home" },
  street:  String,
  city:    String,
  state:   String,
  country: String,
  zipCode: String,
  phone:   String,
  isDefault: { type: Boolean, default: false },
});

const userSchema = Schema(
  {
    name:     { type: String, required: true, minlength: 3 },
    email:    { type: String, required: true, unique: true },
    password: { type: String, required: true, minlength: 6 },
    phone:    { type: String, unique: true, required: true },
    avatar:   { type: String, default: "" },
    role:     { type: String, enum: ["customer", "seller", "admin"], default: "customer" },

    // ✅ FIX: added missing fields
    isVerified:               { type: Boolean, default: false },
    verificationToken:        { type: String },
    verificationTokenExpires: { type: Date },
    resetPasswordToken:       { type: String },
    resetPasswordExpires:     { type: Date },

    // Profile extras
    addresses:    [addressSchema],
    wishlist:     [{ type: Schema.Types.ObjectId, ref: "Product" }],
    walletBalance:{ type: Number, default: 0 },
    loyaltyPoints:{ type: Number, default: 0 },

    // Stripe
    stripeCustomerId: { type: String },

    isActive:  { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

export default model("User", userSchema);
