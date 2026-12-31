import { trpc } from "@/lib/trpc";
import { DEMO_USER, exitDemoMode, isDemoMode } from "@/lib/demo";
import { useCallback, useState } from "react";

type UseAuthOptions = {
  redirectOnUnauthenticated?: boolean;
  redirectPath?: string;
};

export function useAuth(_options?: UseAuthOptions) {
  const utils = trpc.useUtils();
  const [demo] = useState(isDemoMode);
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
    enabled: !demo,
  });
  const logoutMutation = trpc.auth.logout.useMutation();

  const refresh = useCallback(async () => {
    await utils.auth.me.invalidate();
  }, [utils]);

  const logout = useCallback(async () => {
    exitDemoMode();
    try {
      if (!demo) await logoutMutation.mutateAsync();
    } catch {
      /* sair mesmo se o servidor não responder */
    } finally {
      await utils.auth.me.invalidate().catch(() => undefined);
      window.location.href = "/login";
    }
  }, [demo, logoutMutation, utils]);

  if (demo) {
    return {
      user: DEMO_USER,
      loading: false,
      error: null,
      isAuthenticated: true,
      isDemo: true,
      refresh,
      logout,
    };
  }

  return {
    user: meQuery.data ?? null,
    loading: meQuery.isLoading,
    error: meQuery.error ?? null,
    isAuthenticated: Boolean(meQuery.data),
    isDemo: false,
    refresh,
    logout,
  };
}
