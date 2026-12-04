import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import config from "../../config/env";
import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import type { ILogin, ISignup, IUser } from "./auth.interface";

const createToken = (
  jwtPayload: { id: number; role: string },
  secret: string,
  expiresIn: string,
) => {
  return jwt.sign(jwtPayload, secret, {
    expiresIn: expiresIn as NonNullable<SignOptions["expiresIn"]>,
  });
};

const signupUserIntoDB = async (payload: ISignup) => {
  const { name, email, password } = payload;
  const role = payload.role ?? "attendee";

  const hashPassword = await bcrypt.hash(password, 10);

  const result = await pool.query(
    `
    INSERT INTO users (name,email,password,role) VALUES
    ($1,$2,$3,$4)
    RETURNING id, name, email, role, created_at, updated_at
    `,
    [name, email, hashPassword, role],
  );
  return result;
};

const loginUserIntoDB = async (payload: ILogin) => {
  const { email, password } = payload;

  const result = await pool.query<IUser>(
    `
    SELECT * FROM users WHERE email=$1
    `,
    [email],
  );
  const user = result.rows[0];

  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AppError(401, "Invalid email or password");
  }

  const jwtPayload = {
    id: user.id,
    role: user.role,
  };

  const token = createToken(
    jwtPayload,
    config.jwt_secret,
    config.jwt_expires_in,
  );

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
};

export const authService = {
  signupUserIntoDB,
  loginUserIntoDB,
};
