/**
 * Banco local de teste (SQLite via node:sqlite, embutido no Node 24).
 *
 * Só é usado quando LOCAL_MODE=1. Espelha as tabelas de
 * drizzle/schema.ts (MySQL), que continua intacto para produção/Manus.
 * A única coluna extra é users.passwordHash, usada pelo login local.
 */
import { createRequire } from "node:module";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import type {
  Approval,
  Briefing,
  Budget,
  Comment,
  Contract,
  InsertApproval,
  InsertBriefing,
  InsertBudget,
  InsertComment,
  InsertContract,
  InsertProject,
  InsertUser,
  Project,
  User,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _sqlite: DatabaseSyncType | null = null;

function getSqlite(): DatabaseSyncType {
  if (_sqlite) return _sqlite;
  const dbPath = path.isAbsolute(ENV.localDbPath)
    ? ENV.localDbPath
    : path.join(process.cwd(), ENV.localDbPath);
  // createRequire: carregamento preguiçoso, só no modo local
  // (ferramentas antigas não resolvem "node:sqlite" em import estático).
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
    DatabaseSync: typeof DatabaseSyncType;
  };
  _sqlite = new DatabaseSync(dbPath);
  _sqlite.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      openId TEXT NOT NULL UNIQUE,
      name TEXT,
      email TEXT,
      loginMethod TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      passwordHash TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      lastSignedIn TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      clientName TEXT NOT NULL,
      clientEmail TEXT,
      status TEXT NOT NULL DEFAULT 'briefing',
      progress INTEGER DEFAULT 0,
      dueDate TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS briefings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL,
      objective TEXT,
      targetAudience TEXT,
      "references" TEXT,
      deliverables TEXT,
      timeline TEXT,
      budget TEXT,
      generatedContent TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS contracts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL,
      title TEXT NOT NULL,
      templateType TEXT,
      content TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      signedAt TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      fileUrl TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      approvalId INTEGER NOT NULL,
      userId INTEGER NOT NULL,
      content TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      clientName TEXT NOT NULL,
      clientEmail TEXT,
      projectTitle TEXT NOT NULL,
      description TEXT,
      amount TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'BRL',
      items TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      validUntil TEXT,
      approvedAt TEXT,
      finalizedProjectId INTEGER,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  return _sqlite;
}

type Row = Record<string, unknown>;

const DATE_FIELDS = [
  "createdAt",
  "updatedAt",
  "lastSignedIn",
  "dueDate",
  "signedAt",
  "validUntil",
  "approvedAt",
] as const;

function toRecord<T>(row: Row | undefined): T | undefined {
  if (!row) return undefined;
  const out: Row = { ...row };
  for (const field of DATE_FIELDS) {
    const value = out[field];
    if (typeof value === "string") {
      // SQLite grava "YYYY-MM-DD HH:MM:SS" (UTC); normaliza para Date.
      out[field] = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
    }
  }
  return out as T;
}

function all<T>(sql: string, ...params: (string | number | null)[]): T[] {
  const rows = getSqlite().prepare(sql).all(...params) as Row[];
  return rows.map(row => toRecord<T>(row) as T);
}

function one<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
  const row = getSqlite().prepare(sql).get(...params) as Row | undefined;
  return toRecord<T>(row);
}

function insert(table: string, data: Record<string, unknown>): { insertId: number } {
  const entries = Object.entries(data).filter(([, v]) => v !== undefined);
  const columns = entries.map(([k]) => `"${k}"`).join(", ");
  const placeholders = entries.map(() => "?").join(", ");
  const values = entries.map(([, v]) =>
    v instanceof Date ? v.toISOString() : (v as string | number | null)
  );
  const result = getSqlite()
    .prepare(`INSERT INTO ${table} (${columns}) VALUES (${placeholders})`)
    .run(...values);
  return { insertId: Number(result.lastInsertRowid) };
}

/** Usuário local com o hash da senha (nunca sai do servidor). */
export type LocalUserRow = User & { passwordHash: string | null };

export function localGetUserByOpenId(openId: string): User | undefined {
  const user = one<LocalUserRow>("SELECT * FROM users WHERE openId = ?", openId);
  if (!user) return undefined;
  const { passwordHash: _ignored, ...rest } = user;
  return rest as User;
}

export function localGetUserByEmail(email: string): LocalUserRow | undefined {
  return one<LocalUserRow>(
    "SELECT * FROM users WHERE lower(email) = lower(?)",
    email
  );
}

export function localCreateUser(data: {
  name: string;
  email: string;
  passwordHash: string;
}): User {
  const openId = `email:${data.email.toLowerCase()}`;
  insert("users", {
    openId,
    name: data.name,
    email: data.email.toLowerCase(),
    loginMethod: "email",
    role: "user",
    passwordHash: data.passwordHash,
  });
  return localGetUserByOpenId(openId) as User;
}

export function localUpsertUser(user: InsertUser): void {
  const existing = localGetUserByOpenId(user.openId);
  if (!existing) {
    insert("users", {
      openId: user.openId,
      name: user.name ?? null,
      email: user.email ?? null,
      loginMethod: user.loginMethod ?? null,
      role: user.role ?? "user",
      lastSignedIn: (user.lastSignedIn ?? new Date()).toISOString(),
    });
    return;
  }
  const sets: string[] = ["updatedAt = datetime('now')"];
  const values: (string | number | null)[] = [];
  for (const field of ["name", "email", "loginMethod", "role"] as const) {
    if (user[field] !== undefined) {
      sets.push(`"${field}" = ?`);
      values.push(user[field] ?? null);
    }
  }
  sets.push("lastSignedIn = ?");
  values.push((user.lastSignedIn ?? new Date()).toISOString());
  values.push(user.openId);
  getSqlite()
    .prepare(`UPDATE users SET ${sets.join(", ")} WHERE openId = ?`)
    .run(...values);
}

export function localGetUserProjects(userId: number): Project[] {
  return all<Project>(
    "SELECT * FROM projects WHERE userId = ? ORDER BY createdAt, id",
    userId
  );
}

export function localGetProjectById(projectId: number): Project | undefined {
  return one<Project>("SELECT * FROM projects WHERE id = ?", projectId);
}

export function localCreateProject(data: InsertProject) {
  return insert("projects", { ...data });
}

export function localGetProjectBriefing(projectId: number): Briefing | undefined {
  return one<Briefing>(
    "SELECT * FROM briefings WHERE projectId = ? ORDER BY id LIMIT 1",
    projectId
  );
}

export function localCreateBriefing(data: InsertBriefing) {
  return insert("briefings", { ...data });
}

export function localGetProjectContracts(projectId: number): Contract[] {
  return all<Contract>(
    "SELECT * FROM contracts WHERE projectId = ? ORDER BY createdAt, id",
    projectId
  );
}

export function localCreateContract(data: InsertContract) {
  return insert("contracts", { ...data });
}

export function localGetProjectApprovals(projectId: number): Approval[] {
  return all<Approval>(
    "SELECT * FROM approvals WHERE projectId = ? ORDER BY createdAt, id",
    projectId
  );
}

export function localCreateApproval(data: InsertApproval) {
  return insert("approvals", { ...data });
}

export function localGetApprovalComments(approvalId: number): Comment[] {
  return all<Comment>(
    "SELECT * FROM comments WHERE approvalId = ? ORDER BY createdAt, id",
    approvalId
  );
}

export function localCreateComment(data: InsertComment) {
  return insert("comments", { ...data });
}

export function localGetUserBudgets(userId: number): Budget[] {
  return all<Budget>(
    "SELECT * FROM budgets WHERE userId = ? ORDER BY createdAt, id",
    userId
  );
}

export function localGetBudgetById(id: number): Budget | null {
  return one<Budget>("SELECT * FROM budgets WHERE id = ?", id) ?? null;
}

export function localCreateBudget(data: InsertBudget) {
  return insert("budgets", { ...data });
}

export function localUpdateBudgetStatus(id: number, status: string, approvedAt?: Date) {
  if (approvedAt) {
    return getSqlite()
      .prepare(
        "UPDATE budgets SET status = ?, approvedAt = ?, updatedAt = datetime('now') WHERE id = ?"
      )
      .run(status, approvedAt.toISOString(), id);
  }
  return getSqlite()
    .prepare("UPDATE budgets SET status = ?, updatedAt = datetime('now') WHERE id = ?")
    .run(status, id);
}

export function localFinalizeBudget(id: number, projectId: number) {
  return getSqlite()
    .prepare(
      "UPDATE budgets SET status = 'finalized', finalizedProjectId = ?, updatedAt = datetime('now') WHERE id = ?"
    )
    .run(projectId, id);
}
