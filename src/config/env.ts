import dotenv from "dotenv";
import path from "path";

dotenv.config({
  path: path.join(process.cwd(), ".env"),
});

const required = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const config = {
  port: Number(process.env.PORT?.trim() || 3000),
  connection_string: required("DATABASE_URL"),
  jwt_secret: required("JWT_SECRET"),
  jwt_expires_in: process.env.JWT_EXPIRES_IN?.trim() || "7d",
};

export default config;
