import type { Request, RequestHandler } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import config from "../config/env";
import { AppError } from "../utils/AppError";
import type { IJwtUser, Role } from "../utils/types";

declare global {
  namespace Express {
    interface Request {
      user?: IJwtUser;
    }
  }
}

const extractToken = (header: string | undefined): string | null => {
  if (!header) return null;

  const parts = header.trim().split(/\s+/);
  const [first, second] = parts;

  if (parts.length === 1 && first && first.toLowerCase() !== "bearer") return first;
  if (parts.length === 2 && first?.toLowerCase() === "bearer" && second) return second;
  return null;
};

const verifyToken = (token: string): IJwtUser => {
  let decoded: string | JwtPayload;

  try {
    decoded = jwt.verify(token, config.jwt_secret);
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }

  if (
    typeof decoded !== "object" ||
    typeof decoded.id !== "number" ||
    (decoded.role !== "attendee" && decoded.role !== "organizer")
  ) {
    throw new AppError(401, "Invalid or expired token");
  }

  return { id: decoded.id, role: decoded.role };
};

export const auth = (...allowedRoles: Role[]): RequestHandler => {
  return (req, _res, next) => {
    try {
      const token = extractToken(req.headers.authorization);
      if (!token) {
        throw new AppError(401, "Authentication token is missing or malformed");
      }

      const user = verifyToken(token);
      if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
        throw new AppError(403, "You do not have permission to perform this action");
      }

      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
};

export const getAuthUser = (req: Request): IJwtUser => {
  if (!req.user) {
    throw new AppError(401, "Authentication required");
  }
  return req.user;
};
