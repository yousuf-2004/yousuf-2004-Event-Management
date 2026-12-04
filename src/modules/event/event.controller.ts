import type { NextFunction, Request, Response } from "express";
import { AppError, type IFieldError } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import { eventService } from "./event.service";

const EVENT_FIELDS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price",
];

const getEventId = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    throw new AppError(400, "Invalid event id");
  }
  return id;
};

const checkEventFields = (payload: any, fields: string[]) => {
  const errors: IFieldError[] = [];

  for (const field of fields) {
    const value = payload[field];

    if (field === "total_seats") {
      if (!Number.isInteger(value) || value < 1) {
        errors.push({
          field,
          message: "Must be a whole number greater than 0",
        });
      }
    } else if (field === "price") {
      if (typeof value !== "number" || value < 0) {
        errors.push({ field, message: "Must be a number, 0 or greater" });
      }
    } else if (typeof value !== "string" || !value.trim()) {
      errors.push({ field, message: "Is required" });
    } else if (field === "date" && Number.isNaN(Date.parse(value))) {
      errors.push({ field, message: "Must be a valid date" });
    }
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }
};

const createEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = req.body ?? {};
    checkEventFields(payload, EVENT_FIELDS);

    const result = await eventService.createEventIntoDB(payload, req.user!.id);

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Event created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const getAllEvents = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { search } = req.query;
    if (search !== undefined && typeof search !== "string") {
      throw new AppError(400, "search must be a single text value");
    }

    const result = await eventService.getAllEventsFromDB(search?.trim());

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Events retrieved successfully",
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const getSingleEvent = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await eventService.getSingleEventFromDB(getEventId(req));

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Event retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updateEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = getEventId(req);
    const payload = req.body ?? {};

    const fields = EVENT_FIELDS.filter((field) => payload[field] !== undefined);
    if (fields.length === 0) {
      throw new AppError(400, "At least one updatable field is required");
    }
    checkEventFields(payload, fields);

    const result = await eventService.updateEventFromDB(
      payload,
      id,
      req.user!.id,
      req.user!.role,
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Event updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const deleteEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await eventService.deleteEventFromDB(
      getEventId(req),
      req.user!.id,
      req.user!.role,
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Event deleted successfully",
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

export const eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
