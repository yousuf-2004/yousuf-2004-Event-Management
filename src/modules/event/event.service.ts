import type { PoolClient } from "pg";
import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import type { Role } from "../../utils/types";
import type { IEvent, IEventRow, IUpdateEvent } from "./event.interface";

const UPDATABLE_COLUMNS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price",
] as const;

const createEventIntoDB = async (payload: IEvent, organizerId: number) => {
  const { title, description, category, date, location, total_seats, price } =
    payload;

  const result = await pool.query<IEventRow>(
    `
    INSERT INTO events (title,description,category,date,location,total_seats,available_seats,price,organizer_id) VALUES
    ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *
    `,
    [
      title,
      description,
      category,
      date,
      location,
      total_seats,
      total_seats,
      price,
      organizerId,
    ],
  );
  return result;
};

const getAllEventsFromDB = async (search?: string) => {
  if (!search) {
    const result = await pool.query<IEventRow>(`
      SELECT * FROM events ORDER BY created_at DESC, id DESC
      `);
    return result;
  }

  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;

  const result = await pool.query<IEventRow>(
    `
    SELECT * FROM events
    WHERE title ILIKE $1 OR description ILIKE $1
    ORDER BY created_at DESC, id DESC
    `,
    [pattern],
  );
  return result;
};

const getSingleEventFromDB = async (id: number) => {
  const result = await pool.query<
    IEventRow & { organizer_name: string; organizer_email: string }
  >(
    `
    SELECT e.*, u.name AS organizer_name, u.email AS organizer_email
    FROM events e
    JOIN users u ON u.id = e.organizer_id
    WHERE e.id=$1
    `,
    [id],
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, "Event not found");
  }

  const { organizer_name, organizer_email, created_at, updated_at, ...event } =
    row;

  return {
    ...event,
    organizer: {
      id: event.organizer_id,
      name: organizer_name,
      email: organizer_email,
    },
    created_at,
    updated_at,
  };
};

const findOwnedEventForUpdate = async (
  client: PoolClient,
  eventId: number,
  userId: number,
  userRole: Role,
) => {
  const result = await client.query<IEventRow>(
    `
    SELECT * FROM events WHERE id=$1 FOR UPDATE
    `,
    [eventId],
  );
  const event = result.rows[0];

  if (!event) {
    throw new AppError(404, "Event not found");
  }
  if (userRole !== "organizer" || event.organizer_id !== userId) {
    throw new AppError(403, "You can only manage your own events");
  }
  return event;
};

const updateEventFromDB = async (
  payload: IUpdateEvent,
  eventId: number,
  userId: number,
  userRole: Role,
) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await findOwnedEventForUpdate(client, eventId, userId, userRole);

    const sets: string[] = [];
    const values: unknown[] = [];
    const addColumn = (column: string, value: unknown) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };

    for (const column of UPDATABLE_COLUMNS) {
      if (payload[column] !== undefined) {
        addColumn(column, payload[column]);
      }
    }

    if (payload.total_seats !== undefined) {
      const soldResult = await client.query<{ sold: number }>(
        `
        SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
        FROM bookings
        WHERE event_id=$1 AND status='confirmed'
        `,
        [eventId],
      );
      const sold = soldResult.rows[0]?.sold ?? 0;

      if (payload.total_seats < sold) {
        throw new AppError(
          400,
          `total_seats cannot be lower than the ${sold} tickets already sold`,
        );
      }
      addColumn("available_seats", payload.total_seats - sold);
    }

    values.push(eventId);
    const result = await client.query<IEventRow>(
      `
      UPDATE events SET ${sets.join(", ")}, updated_at = NOW()
      WHERE id=$${values.length} RETURNING *
      `,
      values,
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

const deleteEventFromDB = async (
  eventId: number,
  userId: number,
  userRole: Role,
) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await findOwnedEventForUpdate(client, eventId, userId, userRole);

    const confirmed = await client.query(
      `
      SELECT 1 FROM bookings WHERE event_id=$1 AND status='confirmed' LIMIT 1
      `,
      [eventId],
    );
    if (confirmed.rows.length > 0) {
      throw new AppError(
        400,
        "Cannot delete an event that has confirmed bookings",
      );
    }

    const result = await client.query(
      `
      DELETE FROM events WHERE id=$1
      `,
      [eventId],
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

export const eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventFromDB,
  deleteEventFromDB,
};
