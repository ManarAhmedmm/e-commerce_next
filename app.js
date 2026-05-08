import express from "express";
import mongoose from "mongoose";
import morgan from "morgan";
import dotenv from "dotenv";
import cors from "cors";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

dotenv.config();

const app = express();

// ── DB ────────────────────────────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ DB Connected"))
  .catch((err) => console.error("❌ DB Error:", err.message));

// ── IMPORTANT: Stripe webhook needs raw body BEFORE express.json ──────────────
import orderRoutes from "./routers/orderRoutes.js";
app.use("/orders/stripe-webhook", express.raw({ type: "application/json" }));

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || "*", credentials: true }));
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
app.use("/uploads", express.static(join(__dirname, "uploads")));

// ── Routes ────────────────────────────────────────────────────────────────────
import userRoutes     from "./routers/userRoutes.js";
import authRoutes     from "./routers/authRoutes.js";
import categoryRoutes from "./routers/categoryRoutes.js";
import productRoutes  from "./routers/productRoutes.js";
import cartRoutes     from "./routers/cartRoutes.js";
import adminRoutes    from "./routers/adminRoutes.js";

app.use("/users",      userRoutes);
app.use("/users",      authRoutes);
app.use("/categories", categoryRoutes);
app.use("/products",   productRoutes);
app.use("/cart",       cartRoutes);
app.use("/orders",     orderRoutes);
app.use("/admin",      adminRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (req, res) => res.json({ status: "ok" }));

// ── Error handler ─────────────────────────────────────────────────────────────
import errorHandlingMW from "./middelwares/errorHandling.js";
app.use(errorHandlingMW);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`));
