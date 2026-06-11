import type { NextFunction, Request, Response } from "express";
import { verifyAuthToken } from "../lib/auth.js";

export type AuthedRequest = Request & {
  auth?: {
    userId: string;
    username: string;
  };
};

export function requireAuth(
  request: AuthedRequest,
  response: Response,
  next: NextFunction
) {
  const token = request.cookies?.admin_token;

  if (!token) {
    response.status(401).json({ message: "Nao autenticado." });
    return;
  }

  try {
    request.auth = verifyAuthToken(token);
    next();
  } catch {
    response.status(401).json({ message: "Sessao invalida." });
  }
}
