import User from "../models/user.js";
import HTTPError from "../utlis/httpError.js";
import jwt from "jsonwebtoken";

import crypto from "crypto";
import nodemailer from "nodemailer";

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, role } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return next(new HTTPError(404, "Email already in use"));
    }

    //  generate token
    const verificationToken = crypto.randomBytes(32).toString("hex");

    const user = new User({
      name,
      email,
      password,
      phone,
      role,
      verificationToken,
      verificationTokenExpires: Date.now() + 3600000, // ساعة
    });

    await user.save();

    //  send email
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL,
        pass: process.env.EMAIL_PASS,
      },
    });

    const link = `http://localhost:4000/users/verify/${verificationToken}`;

    await transporter.sendMail({
      to: user.email,
      subject: "Verify your email",
      html: `
        <h2>Confirm your account</h2>
        <p>Click here:</p>
        <a href="${link}">Verify Email</a>
      `,
    });

    res.status(201).json({
      message: "User registered. Check your email to verify your account",
    });
  } catch (err) {
    next(err);
  }
};
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (!existingUser)
      return next(new HTTPError(404, "Email or password not valid"));

    const isMatched = await existingUser.comparePassword(password);
    if (!isMatched)
      return next(new HTTPError(404, "Email or password not valid"));
    if (!existingUser.isVerified) {
      return next(new HTTPError(400, "Please verify your email first"));
    }
    const accessToken = jwt.sign(
      { userID: existingUser._id, role: existingUser.role },
      process.env.JWT_ACCESS_TOKEN_SECRET,
      {
        expiresIn: process.env.JWT_ACCESS_TOKEN_EXP,
      },
    );
    res.status(200).json({ message: "User login successfully", accessToken });
  } catch (err) {
    next(err);
  }
};
export const verifyEmail = async (req, res, next) => {
  try {
    const user = await User.findOne({
      verificationToken: req.params.token,
      verificationTokenExpires: { $gt: Date.now() },
    });

    if (!user) {
      return next(new HTTPError(400, "Invalid or expired token"));
    }

    user.isVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;

    await user.save();

    res.send("Email verified successfully ");
  } catch (err) {
    next(err);
  }
};
