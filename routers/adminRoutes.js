import { Router } from "express";
import { authMiddleware, allowedTo } from "../middelwares/authMW.js";
import { getDashboard, getPromoCodes, createPromoCode, updatePromoCode, deletePromoCode } from "../controllers/adminController.js";

const router = Router();
router.use(authMiddleware, allowedTo("admin"));

router.get("/dashboard", getDashboard);
router.get("/promo-codes",      getPromoCodes);
router.post("/promo-codes",     createPromoCode);
router.put("/promo-codes/:id",  updatePromoCode);
router.delete("/promo-codes/:id", deletePromoCode);

export default router;
