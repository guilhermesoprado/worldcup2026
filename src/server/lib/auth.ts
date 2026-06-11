import jwt from "jsonwebtoken";
import { env } from "./env.js";

export type AuthPayload = {
  userId: string;
  username: string;
};

export function signAuthToken(payload: AuthPayload) {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "7d" });
}

export function verifyAuthToken(token: string) {
  return jwt.verify(token, env.jwtSecret) as AuthPayload;
}
