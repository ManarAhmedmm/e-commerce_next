import { Router } from "express";
import { UserValidation } from "../validation/userValidation.js";
import { LoginValidation } from "../validation/loginValidation.js";
import {validationMiddleware} from "../middelwares/validationMiddleware.js"
import { register ,verifyEmail,login} from "../controllers/authController.js";

const router = Router();
router.post("/register", UserValidation,validationMiddleware, register);


router.get("/verify/:token", verifyEmail);
router.post("/login", LoginValidation, validationMiddleware, login);
export default router;