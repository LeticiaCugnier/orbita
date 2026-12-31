import { defineConfig } from "drizzle-kit";

// `drizzle-kit generate` não precisa de banco; só `migrate` usa a URL de verdade.
// Sem DATABASE_URL, usa um endereço fictício para o generate funcionar offline.
const connectionString =
  process.env.DATABASE_URL ?? "mysql://localhost:3306/orbita";

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    url: connectionString,
  },
});
