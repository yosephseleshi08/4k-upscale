import React, { useState } from 'react';
import { Lock, ShieldCheck, Sun, Moon, Eye, EyeOff, ArrowRight } from 'lucide-react';
import type { AuthStatus, ThemeMode } from '../types/vault';
import { loginVault, setupVaultPassword } from '../services/vaultApi';

interface VaultAuthGateProps {
  authStatus: AuthStatus;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: () => Promise<void>;
}

export const VaultAuthGate: React.FC<VaultAuthGateProps> = ({
  authStatus,
  theme,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSetup = authStatus.needsSetup;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSetup) {
      if (password.length < 6) {
        setError('Please choose a password with at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError('Enter your vault password.');
      return;
    }

    setLoading(true);
    try {
      if (isSetup) {
        await setupVaultPassword(password);
      } else {
        await loginVault(password);
      }
      setPassword('');
      setConfirmPassword('');
      await onAuthenticated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to unlock your vault.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-[#F8FAFC] dark:bg-[#0B0D12] text-slate-900 dark:text-slate-100">
      <div className="fixed top-4 right-4">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4" />
              <span>Dark</span>
            </>
          )}
        </button>
      </div>

      <div className="w-full max-w-md bg-white dark:bg-[#131720] border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-sm p-7 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center shrink-0">
            {isSetup ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              My Vault
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isSetup
                ? 'Set a password to protect your personal vault'
                : 'Enter your password to open your personal vault'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="vault-password"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isSetup ? 'Create Vault Password' : 'Vault Password'}
            </label>
            <div className="relative">
              <input
                id="vault-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                placeholder={isSetup ? 'At least 6 characters' : 'Enter password'}
                className="w-full px-3.5 py-2.5 pr-10 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20 focus:border-slate-400 dark:focus:border-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {isSetup && (
            <div>
              <label
                htmlFor="vault-password-confirm"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Confirm Password
              </label>
              <input
                id="vault-password-confirm"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-100/20 focus:border-slate-400 dark:focus:border-slate-600"
              />
            </div>
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-lg text-xs font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <span>
              {loading
                ? 'Opening Vault...'
                : isSetup
                  ? 'Create & Open Vault'
                  : 'Unlock Vault'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="mt-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {authStatus.storageMode === 'browser'
            ? 'Running in browser storage mode (static hosting). Your vault data is stored locally in this browser, and Diary / Journey entries have an extra AES-256-GCM encryption lock.'
            : authStatus.envPasscodeActive
              ? 'Access is configured via server environment passcode. Your Diary entries use an additional client-side encryption key.'
              : 'Your data persists privately on the server, and Diary / Journey entries have an extra client-side AES-256-GCM encryption lock.'}
        </p>
      </div>
    </div>
  );
};
