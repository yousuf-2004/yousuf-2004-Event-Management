import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "../utils/AppError";

const BAD_INPUT_CODES = new Set(["22001", "22003", "22007", "22008", "22021", "22P02", "23502", "23503", "23514"]);

const toAppError = (error: unknown): AppError => {
    if (error instanceof AppError) return error;

    const { code, status, type } = (error ?? {}) as { code?: string; status?: number; type?: string };

    if (type === "entity.parse.failed") return new AppError(400, "Invalid JSON in request body");
    if (status && status >= 400 && status < 500) return new AppError(status, "Invalid request");
    if (code === "23505") return new AppError(409, "Email already registered");
    if (code && BAD_INPUT_CODES.has(code)) return new AppError(400, "Invalid input data");

    console.error(error);
    return new AppError(500, "Internal Server Error");
};

export const notFound: RequestHandler = (req) => {
    throw new AppError(404, `Route not found: ${req.method} ${req.path}`);
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) {
        next(error);
        return;
    }

    const { statusCode, message, errors } = toAppError(error);
    res.status(statusCode).json({
        success: false,
        message,
        ...(errors && { errors }),
    });
};
