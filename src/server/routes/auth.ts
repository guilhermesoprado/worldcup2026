import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { signAuthToken } from "../lib/auth.js";
import { requireAuth, type AuthedRequest } from "../middleware/require-auth.js";
import { readDatabase } from "../data/store.js";

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1)
});

export const authRouter = Router();

authRouter.post("/login", async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Dados de login invalidos." });
    return;
  }

  const admin = (await readDatabase()).adminUsers.find(
    (entry) => entry.username === parsed.data.username
  );

  if (!admin) {
    response.status(401).json({ message: "Usuario ou senha invalidos." });
    return;
  }

  const passwordMatches = await bcrypt.compare(parsed.data.password, admin.passwordHash);

  if (!passwordMatches) {
    response.status(401).json({ message: "Usuario ou senha invalidos." });
    return;
  }

  const token = signAuthToken({
    userId: admin.id,
    username: admin.username
  });

  response.cookie("admin_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  response.json({
    user: {
      id: admin.id,
      username: admin.username
    }
  });
});

authRouter.post("/logout", (_request, response) => {
  response.clearCookie("admin_token");
  response.json({ success: true });
});

authRouter.get("/me", requireAuth, async (request: AuthedRequest, response) => {
  response.json({
    user: request.auth
  });
});
