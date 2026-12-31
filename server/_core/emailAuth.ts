/**
 * Login próprio e-mail + senha (AUTH_MODE=email).
 * Funciona em produção com MySQL (DATABASE_URL) e no modo local com SQLite.
 * Senha guardada com scrypt + salt; sessão no mesmo cookie assinado
 * (JWT HS256) usado pelo fluxo Manus.
 */
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Express, Request, Response } from "express";
import { createEmailUser, getUserByEmailWithPassword } from "../db";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [scheme, salt, expected] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const actual = scryptSync(password, salt, SCRYPT_KEYLEN);
  const expectedBuf = Buffer.from(expected, "hex");
  return actual.length === expectedBuf.length && timingSafeEqual(actual, expectedBuf);
}

function isValidEmail(email: unknown): email is string {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function startSession(req: Request, res: Response, openId: string, name: string) {
  const token = await sdk.createSessionToken(openId, {
    name: name || "Designer",
    expiresInMs: ONE_YEAR_MS,
  });
  res.cookie(COOKIE_NAME, token, {
    ...getSessionCookieOptions(req),
    maxAge: ONE_YEAR_MS,
  });
}

export function registerEmailAuthRoutes(app: Express) {
  const mode = (_req: Request, res: Response) => {
    res.json({ authMode: "email", localMode: true });
  };

  const register = async (req: Request, res: Response) => {
    const { name, email, password } = req.body ?? {};
    if (!isValidEmail(email)) {
      res.status(400).json({ error: "Informe um e-mail válido." });
      return;
    }
    if (typeof password !== "string" || password.length < 6) {
      res.status(400).json({ error: "A senha precisa ter pelo menos 6 caracteres." });
      return;
    }
    try {
      if (await getUserByEmailWithPassword(email)) {
        res.status(409).json({ error: "Já existe uma conta com esse e-mail. Faça login." });
        return;
      }
      const displayName =
        typeof name === "string" && name.trim() ? name.trim() : email.split("@")[0];
      const user = await createEmailUser({
        name: displayName,
        email,
        passwordHash: hashPassword(password),
      });
      await startSession(req, res, user.openId, user.name ?? displayName);
      res.status(201).json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
    } catch (error) {
      console.error("[EmailAuth] Falha no cadastro:", error);
      res.status(500).json({ error: "Não foi possível criar a conta agora." });
    }
  };

  const login = async (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (!isValidEmail(email) || typeof password !== "string") {
      res.status(400).json({ error: "Informe e-mail e senha." });
      return;
    }
    try {
      const user = await getUserByEmailWithPassword(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: "E-mail ou senha incorretos." });
        return;
      }
      await startSession(req, res, user.openId, user.name ?? "");
      res.json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
    } catch (error) {
      console.error("[EmailAuth] Falha no login:", error);
      res.status(500).json({ error: "Não foi possível entrar agora." });
    }
  };

  app.get("/api/auth/email/mode", mode);
  app.post("/api/auth/email/register", register);
  app.post("/api/auth/email/login", login);
  // Apelidos antigos do modo local (compatibilidade).
  app.get("/api/local-auth/mode", mode);
  app.post("/api/local-auth/register", register);
  app.post("/api/local-auth/login", login);
}
