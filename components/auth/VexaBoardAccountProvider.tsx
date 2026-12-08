'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/lib/hooks/use-i18n';
import {
  WorkbenchShellExtensionsProvider,
  type WorkbenchShellExtensions,
} from '@/lib/workbench/shell-extensions';
import { Button } from '@/components/ui/button';

export interface VexaBoardClientSession {
  readonly mode: 'public' | 'personal' | 'shared-team' | 'anonymous-dev';
  readonly authenticated: boolean;
  readonly loginPath: string;
  readonly logoutPath: string;
  readonly user?: {
    readonly name?: string;
    readonly email?: string;
    readonly avatarUrl?: string;
  };
}

interface VexaBoardAuthContextValue {
  readonly session: VexaBoardClientSession;
  readonly signingOut: boolean;
  readonly signIn: () => void;
  readonly signOut: () => Promise<void>;
}

const DEFAULT_SESSION: VexaBoardClientSession = {
  mode: 'anonymous-dev',
  authenticated: true,
  loginPath: '/api/auth/oidc/login',
  logoutPath: '/api/auth/oidc/logout',
};

const VexaBoardAuthContext = createContext<VexaBoardAuthContextValue>({
  session: DEFAULT_SESSION,
  signingOut: false,
  signIn: () => {},
  signOut: async () => {},
});

export function useVexaBoardAuth(): VexaBoardAuthContextValue {
  return useContext(VexaBoardAuthContext);
}

export function VexaBoardAccountProvider({
  initialSession,
  children,
}: {
  readonly initialSession: VexaBoardClientSession;
  readonly children: ReactNode;
}) {
  const { t } = useI18n();
  const [session, setSession] = useState<VexaBoardClientSession>(initialSession);
  const [signingOut, setSigningOut] = useState(false);

  const signIn = useCallback(() => {
    const currentPath =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : '/';
    const url = `${session.loginPath}?returnTo=${encodeURIComponent(currentPath || '/')}`;
    window.location.assign(url);
  }, [session.loginPath]);

  const signOut = useCallback(async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const response = await fetch(session.logoutPath, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      const data = (await response.json().catch(() => ({}))) as { redirectUrl?: string };
      setSession((prev) => ({ ...prev, authenticated: false, user: undefined }));
      window.location.assign(data.redirectUrl || '/');
    } finally {
      setSigningOut(false);
    }
  }, [session.logoutPath, signingOut]);

  const authValue = useMemo<VexaBoardAuthContextValue>(
    () => ({ session, signingOut, signIn, signOut }),
    [session, signingOut, signIn, signOut],
  );

  const shellExtensions = useMemo<WorkbenchShellExtensions>(() => {
    if (session.mode !== 'public') return {};
    return {
      identity: {
        signedIn: session.authenticated,
        name: session.user?.name || session.user?.email || t('auth.accountLabel'),
        avatarUrl: session.user?.avatarUrl,
        detail: session.user?.email,
        signIn: {
          label: t('auth.signIn'),
          onSelect: signIn,
        },
        onSignOut: () => {
          void signOut();
        },
      },
    };
  }, [session, signIn, signOut, t]);

  return (
    <VexaBoardAuthContext.Provider value={authValue}>
      <WorkbenchShellExtensionsProvider value={shellExtensions}>
        {session.mode === 'public' && !session.authenticated ? (
          <PublicSignInGate onSignIn={signIn} />
        ) : (
          children
        )}
      </WorkbenchShellExtensionsProvider>
    </VexaBoardAuthContext.Provider>
  );
}

function PublicSignInGate({ onSignIn }: { readonly onSignIn: () => void }) {
  const { t } = useI18n();
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-lg shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center gap-3">
          <img
            src="/vexaboard-mark.png"
            alt="VexaBoard"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl"
          />
          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            VexaBoard
          </span>
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
          {t('auth.signInRequiredTitle')}
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {t('auth.signInRequiredBody')}
        </p>
        <div className="mt-6">
          <Button
            type="button"
            onClick={onSignIn}
            data-testid="vexaboard-oidc-sign-in"
            className="h-11 w-full bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <LogIn className="mr-2 size-4" aria-hidden="true" />
            {t('auth.signIn')}
          </Button>
        </div>
      </section>
    </main>
  );
}

/** Compact account status and sign-out control for Classic Home in public OIDC mode. */
export function VexaBoardHomeAccountControl() {
  const { t } = useI18n();
  const { session, signingOut, signIn, signOut } = useVexaBoardAuth();
  if (session.mode !== 'public') return null;

  if (!session.authenticated) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={signIn}
        data-testid="home-auth-sign-in"
        className="h-8 gap-1.5 rounded-full border-slate-300 bg-white/90 px-3 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100"
      >
        <LogIn className="size-3.5" aria-hidden="true" />
        {t('auth.signIn')}
      </Button>
    );
  }

  const label = session.user?.name || session.user?.email || t('auth.accountLabel');
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/85 px-2.5 py-1 text-xs text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900/85 dark:text-slate-200">
      <ShieldCheck className="size-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
      <span className="max-w-[140px] truncate font-medium" title={label}>
        {label}
      </span>
      <button
        type="button"
        disabled={signingOut}
        onClick={() => void signOut()}
        data-testid="home-auth-sign-out"
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        <LogOut className="size-3" aria-hidden="true" />
        {t('auth.signOut')}
      </button>
    </div>
  );
}
