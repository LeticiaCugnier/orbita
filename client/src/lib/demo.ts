const DEMO_KEY = "orbita-demo-mode";

export const DEMO_USER = {
  id: 0,
  openId: "demo",
  name: "Letícia (demonstração)",
  email: "demonstracao@orbita.local",
  loginMethod: "demo",
  role: "user" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

export function isDemoMode(): boolean {
  try {
    return sessionStorage.getItem(DEMO_KEY) === "1";
  } catch {
    return false;
  }
}

/** Entra em demonstração sem guardar e-mail nem senha em lugar nenhum. */
export function enterDemoMode() {
  try {
    sessionStorage.setItem(DEMO_KEY, "1");
  } catch {
    /* sessão indisponível: segue mesmo assim */
  }
}

export function exitDemoMode() {
  try {
    sessionStorage.removeItem(DEMO_KEY);
  } catch {
    /* nada a limpar */
  }
}

function demoDataFor(path: string): unknown {
  if (path === "auth.me") return DEMO_USER;
  if (path.endsWith(".list")) return [];
  return { success: true, id: 1 };
}

/**
 * Em demonstração, responde às chamadas tRPC localmente:
 * nada é enviado ao servidor e nenhuma tela quebra sem sessão real.
 */
export function demoFetch(input: RequestInfo | URL): Response {
  const url = new URL(
    typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
    window.location.origin
  );
  const paths = decodeURIComponent(url.pathname.replace(/^\/api\/trpc\//, "")).split(",");
  const body = paths.map(path => ({
    result: { data: { json: demoDataFor(path) } },
  }));
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
