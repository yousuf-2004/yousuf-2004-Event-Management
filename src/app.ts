import express, { type Application } from "express";
import { errorHandler, notFound } from "./middleware/error.middleware";
import { authRoute } from "./modules/auth/auth.route";
import { bookingRoute } from "./modules/booking/booking.route";
import { eventRoute } from "./modules/event/event.route";
import sendResponse from "./utils/sendResponse";

const app: Application = express();

app.use(express.json());

app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);

app.get("/", (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "This is Yousuf Ibrahim"
  });
});

app.use(notFound);
app.use(errorHandler);

export default app;
