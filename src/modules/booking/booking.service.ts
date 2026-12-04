import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import type { IEventRow } from "../event/event.interface";
import type {
  IBooking,
  IBookingRow,
  IBookingWithEventRow,
} from "./booking.interface";

const createBookingIntoDB = async (payload: IBooking, userId: number) => {
  const { event_id, tickets_booked } = payload;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const eventResult = await client.query<IEventRow>(
      `
      SELECT * FROM events WHERE id=$1 FOR UPDATE
      `,
      [event_id],
    );
    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id === userId) {
      throw new AppError(403, "Organizers cannot book their own events");
    }
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "This event has already passed");
    }
    if (event.available_seats < tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    await client.query(
      `
      UPDATE events SET available_seats = available_seats - $1, updated_at = NOW()
      WHERE id=$2
      `,
      [tickets_booked, event_id],
    );

    const result = await client.query<IBookingRow>(
      `
      INSERT INTO bookings (event_id,attendee_id,tickets_booked,total_price)
      SELECT id, $2::int, $3::int, price * $3::int FROM events WHERE id=$1
      RETURNING *
      `,
      [event_id, userId, tickets_booked],
    );

    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const getUserBookingsFromDB = async (userId: number) => {
  const result = await pool.query<IBookingWithEventRow>(
    `
    SELECT b.*, e.title AS event_title, e.date AS event_date, e.location AS event_location
    FROM bookings b
    JOIN events e ON e.id = b.event_id
    WHERE b.attendee_id=$1
    ORDER BY b.created_at DESC, b.id DESC
    `,
    [userId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

const cancelBookingFromDB = async (bookingId: number, userId: number) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const found = await client.query<IBookingRow>(
      `
      SELECT * FROM bookings WHERE id=$1
      `,
      [bookingId],
    );
    const target = found.rows[0];

    if (!target) {
      throw new AppError(404, "Booking not found");
    }
    if (target.attendee_id !== userId) {
      throw new AppError(403, "You can only cancel your own bookings");
    }

    const eventResult = await client.query<IEventRow>(
      `
      SELECT * FROM events WHERE id=$1 FOR UPDATE
      `,
      [target.event_id],
    );
    const lockedResult = await client.query<IBookingRow>(
      `
      SELECT * FROM bookings WHERE id=$1 FOR UPDATE
      `,
      [bookingId],
    );
    const event = eventResult.rows[0];
    const booking = lockedResult.rows[0];

    if (!event || !booking) {
      throw new AppError(404, "Booking not found");
    }
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(
        400,
        "Cannot cancel a booking after the event has started",
      );
    }

    const result = await client.query<IBookingRow>(
      `
      UPDATE bookings SET status = 'cancelled', updated_at = NOW()
      WHERE id=$1 RETURNING *
      `,
      [bookingId],
    );
    await client.query(
      `
      UPDATE events SET available_seats = available_seats + $1, updated_at = NOW()
      WHERE id=$2
      `,
      [booking.tickets_booked, booking.event_id],
    );

    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const bookingService = {
  createBookingIntoDB,
  getUserBookingsFromDB,
  cancelBookingFromDB,
};
