import type { NextFunction, Request, Response } from "express";
import { AppError, type IFieldError } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import { bookingService } from "./booking.service";

const createBooking = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { event_id, tickets_booked } = req.body ?? {};
    const errors: IFieldError[] = [];

    if (!Number.isInteger(event_id) || event_id < 1) {
      errors.push({ field: "event_id", message: "Must be at least 1" });
    }
    if (!Number.isInteger(tickets_booked) || tickets_booked < 1) {
      errors.push({ field: "tickets_booked", message: "Must be at least 1" });
    }
    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }

    const result = await bookingService.createBookingIntoDB(
      req.body,
      req.user!.id,
    );

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Tickets booked successfully",
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const getUserBookings = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await bookingService.getUserBookingsFromDB(req.user!.id);

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Bookings retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const cancelBooking = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      throw new AppError(400, "Invalid booking id");
    }

    const result = await bookingService.cancelBookingFromDB(id, req.user!.id);

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Booking cancelled successfully",
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

export const bookingController = {
  createBooking,
  getUserBookings,
  cancelBooking,
};
