import type { Role } from "../../utils/types";

export interface ISignup {
  name: string;
  email: string;
  password: string;
  role?: Role;
}

export interface ILogin {
  email: string;
  password: string;
}

export interface IUser {
  id: number;
  name: string;
  email: string;
  password: string;
  role: Role;
  created_at: Date;
  updated_at: Date;
}
