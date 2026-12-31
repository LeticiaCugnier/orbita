const localMode = process.env.LOCAL_MODE === "1";

/**
 * Modo de autenticação:
 * - "email": login próprio e-mail/senha (produção independente e modo local).
 * - "manus": OAuth do Manus (só quando OAUTH_SERVER_URL está configurado
 *   e AUTH_MODE não pede "email").
 */
const authMode: "email" | "manus" =
  process.env.AUTH_MODE === "email" || localMode
    ? "email"
    : process.env.AUTH_MODE === "manus" || process.env.OAUTH_SERVER_URL
      ? "manus"
      : "email";

export const ENV = {
  /** Modo local de teste: SQLite + login e-mail/senha, sem Manus/MySQL. */
  localMode,
  localDbPath: process.env.LOCAL_DB_PATH ?? "local.db",
  authMode,
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
};
