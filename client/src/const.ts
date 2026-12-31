export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

/**
 * Login próprio e-mail/senha (produção independente ou modo local),
 * sem OAuth do Manus. Definido no build: VITE_AUTH_MODE=email.
 */
export const IS_EMAIL_AUTH =
  import.meta.env.VITE_AUTH_MODE === "email" ||
  import.meta.env.VITE_LOCAL_MODE === "1";

/** Apelido antigo, mantido para compatibilidade. */
export const IS_LOCAL_MODE = IS_EMAIL_AUTH;

export const getLoginUrl = () => {
  if (IS_EMAIL_AUTH) {
    return "/login";
  }

  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL;
  const appId = import.meta.env.VITE_APP_ID;

  if (!oauthPortalUrl || !appId) {
    console.warn("OAuth não configurado");
    return "/login";
  }

  const redirectUri = `${window.location.origin}/api/oauth/callback`;
  const state = btoa(redirectUri);

  const url = new URL(`${oauthPortalUrl}/app-auth`);
  url.searchParams.set("appId", appId);
  url.searchParams.set("redirectUri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("type", "signIn");

  return url.toString();
};
