import { eq, sql } from "drizzle-orm";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertUser, users, projects, InsertProject, briefings, InsertBriefing, contracts, InsertContract, approvals, InsertApproval, comments, InsertComment, budgets, InsertBudget, Budget } from "../drizzle/schema";
import { ENV } from './_core/env';
import * as local from "./localDb";

let _db: MySql2Database | null = null;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

// TiDB Cloud (e MySQL remoto em geral) exige TLS e recusa conexão sem SSL
// ("Connections using insecure transport are prohibited"). A DATABASE_URL
// não traz parâmetro SSL, então ligamos o SSL aqui para host remoto,
// igual à migração em drizzle.config.ts. Host local segue sem SSL.
function createPool(connectionString: string) {
  let ssl: { rejectUnauthorized: boolean } | undefined;
  try {
    const url = new URL(connectionString);
    if (!LOCAL_HOSTS.has(url.hostname) && !url.searchParams.has("ssl")) {
      ssl = { rejectUnauthorized: true };
    }
  } catch {
    // URL inválida: deixa o mysql2 reportar o erro como antes.
  }
  return mysql.createPool({ uri: connectionString, ...(ssl ? { ssl } : {}) });
}

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(createPool(process.env.DATABASE_URL));
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (ENV.localMode) return local.localUpsertUser(user);
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  if (ENV.localMode) return local.localGetUserByOpenId(openId);
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  if (result.length === 0) return undefined;
  // O hash da senha nunca sai do servidor.
  const { passwordHash: _ignored, ...user } = result[0];
  return user;
}

/** Usuário com hash de senha — só para o login e-mail/senha, nunca expor via API. */
export async function getUserByEmailWithPassword(email: string) {
  if (ENV.localMode) return local.localGetUserByEmail(email);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = lower(${email})`)
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/** Cria conta do login e-mail/senha (MySQL em produção, SQLite no modo local). */
export async function createEmailUser(data: {
  name: string;
  email: string;
  passwordHash: string;
}) {
  if (ENV.localMode) return local.localCreateUser(data);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const email = data.email.toLowerCase();
  const openId = `email:${email}`;
  await db.insert(users).values({
    openId,
    name: data.name,
    email,
    loginMethod: "email",
    role: "user",
    passwordHash: data.passwordHash,
    lastSignedIn: new Date(),
  });
  const user = await getUserByOpenId(openId);
  if (!user) throw new Error("Failed to create user");
  return user;
}

/**
 * Projetos queries
 */
export async function getUserProjects(userId: number) {
  if (ENV.localMode) return local.localGetUserProjects(userId);
  const db = await getDb();
  if (!db) return [];
  return db.select().from(projects).where(eq(projects.userId, userId)).orderBy(projects.createdAt);
}

export async function getProjectById(projectId: number) {
  if (ENV.localMode) return local.localGetProjectById(projectId);
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createProject(data: InsertProject) {
  if (ENV.localMode) return local.localCreateProject(data);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(projects).values(data);
  return result;
}

/**
 * Briefings queries
 */
export async function getProjectBriefing(projectId: number) {
  if (ENV.localMode) return local.localGetProjectBriefing(projectId);
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(briefings).where(eq(briefings.projectId, projectId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createBriefing(data: InsertBriefing) {
  if (ENV.localMode) return local.localCreateBriefing(data);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(briefings).values(data);
}

/**
 * Contracts queries
 */
export async function getProjectContracts(projectId: number) {
  if (ENV.localMode) return local.localGetProjectContracts(projectId);
  const db = await getDb();
  if (!db) return [];
  return db.select().from(contracts).where(eq(contracts.projectId, projectId)).orderBy(contracts.createdAt);
}

export async function createContract(data: InsertContract) {
  if (ENV.localMode) return local.localCreateContract(data);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(contracts).values(data);
}

/**
 * Approvals queries
 */
export async function getProjectApprovals(projectId: number) {
  if (ENV.localMode) return local.localGetProjectApprovals(projectId);
  const db = await getDb();
  if (!db) return [];
  return db.select().from(approvals).where(eq(approvals.projectId, projectId)).orderBy(approvals.createdAt);
}

export async function createApproval(data: InsertApproval) {
  if (ENV.localMode) return local.localCreateApproval(data);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(approvals).values(data);
}

/**
 * Comments queries
 */
export async function getApprovalComments(approvalId: number) {
  if (ENV.localMode) return local.localGetApprovalComments(approvalId);
  const db = await getDb();
  if (!db) return [];
  return db.select().from(comments).where(eq(comments.approvalId, approvalId)).orderBy(comments.createdAt);
}

export async function createComment(data: InsertComment) {
  if (ENV.localMode) return local.localCreateComment(data);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(comments).values(data);
}

/**
 * Budgets queries
 */
export async function getUserBudgets(userId: number) {
  if (ENV.localMode) return local.localGetUserBudgets(userId);
  const db = await getDb();
  if (!db) return [];
  return db.select().from(budgets).where(eq(budgets.userId, userId)).orderBy(budgets.createdAt);
}

export async function getBudgetById(id: number) {
  if (ENV.localMode) return local.localGetBudgetById(id);
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(budgets).where(eq(budgets.id, id)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function createBudget(data: InsertBudget) {
  if (ENV.localMode) return local.localCreateBudget(data);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(budgets).values(data);
}

export async function updateBudgetStatus(id: number, status: string, approvedAt?: Date) {
  if (ENV.localMode) return local.localUpdateBudgetStatus(id, status, approvedAt);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updateData: any = { status, updatedAt: new Date() };
  if (approvedAt) updateData.approvedAt = approvedAt;
  return db.update(budgets).set(updateData).where(eq(budgets.id, id));
}

export async function finalizeBudget(id: number, projectId: number) {
  if (ENV.localMode) return local.localFinalizeBudget(id, projectId);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.update(budgets).set({
    status: "finalized",
    finalizedProjectId: projectId,
    updatedAt: new Date()
  }).where(eq(budgets.id, id));
}
