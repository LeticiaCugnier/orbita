import { defineConfig } from "drizzle-kit";

// `drizzle-kit generate` não precisa de banco; só `migrate` usa a URL de verdade.
// Sem DATABASE_URL, usa um endereço fictício para o generate funcionar offline.
const connectionString =
  process.env.DATABASE_URL ?? "mysql://localhost:3306/orbita";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

// TiDB Cloud (e MySQL remoto em geral) exige TLS e recusa conexão sem SSL
// ("Connections using insecure transport are prohibited"). A DATABASE_URL
// dela não traz parâmetro SSL, então ligamos o SSL aqui para host remoto.
// O drizzle-kit não aceita `ssl` junto de `url` no MySQL, por isso a URL é
// decomposta em campos quando o host é remoto e ainda não há SSL na URL.
function dbCredentials() {
  try {
    const url = new URL(connectionString);
    const isRemote = !LOCAL_HOSTS.has(url.hostname);
    if (!isRemote || url.searchParams.has("ssl")) {
      return { url: connectionString };
    }
    return {
      host: url.hostname,
      port: url.port ? Number(url.port) : 3306,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\//, "")),
      ssl: { rejectUnauthorized: true },
    };
  } catch {
    return { url: connectionString };
  }
}

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: dbCredentials(),
});
