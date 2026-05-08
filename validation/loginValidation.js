import { body } from "express-validator";
export const LoginValidation = [
  body("email")
    .notEmpty()
    .isEmail(),

  body("password")
    .notEmpty()
];