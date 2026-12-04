import type { NextFunction, Request, Response } from "express";
import { AppError, type IFieldError } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import { authService } from "./auth.service";

const signupUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password, role } = req.body ?? {};
    const errors: IFieldError[] = [];

    if (typeof name !== "string" || !name.trim()) {
      errors.push({ field: "name", message: "Name is required" });
    }
    if (typeof email !== "string" || !email.includes("@")) {
      errors.push({ field: "email", message: "A valid email is required" });
    }
    if (typeof password !== "string" || !password.trim()) {
      errors.push({
        field: "password",
        message: "Password is required",
      });
    } else if (password.length < 6) {
      errors.push({
        field: "password",
        message: "Password must be at least 6 characters",
      });
    }
    if (role !== undefined && role !== "attendee" && role !== "organizer") {
      errors.push({
        field: "role",
        message: "Role must be attendee or organizer",
      });
    }
    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }

    const result = await authService.signupUserIntoDB(req.body);

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "User registered successfully",
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const loginUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body ?? {};
    const errors: IFieldError[] = [];

    if (typeof email !== "string" || !email) {
      errors.push({ field: "email", message: "Email is required" });
    }
    if (typeof password !== "string" || !password) {
      errors.push({ field: "password", message: "Password is required" });
    }
    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }

    const { token, user } = await authService.loginUserIntoDB(req.body);

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Login successful",
      data: { token, user },
    });
  } catch (error) {
    next(error);
  }
};

export const authController = {
  signupUser,
  loginUser,
};
