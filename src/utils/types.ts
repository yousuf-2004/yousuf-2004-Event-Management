export type Role = "attendee" | "organizer";

export interface IJwtUser {
  id: number;
  role: Role;
}

export const USER_ROLE = {
  attendee: "attendee",
  organizer: "organizer",
} as const;
