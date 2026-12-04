import React, { useEffect, useState } from 'react';
import {
  Cloud,
  DownloadCloud,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { normalizeCrmBaseUrl, type CrmSyncConfig } from '../services/cloudSync';

interface CloudSyncModalProps {
  isOpen: boolean;
  config: CrmSyncConfig;
  isBusy: boolean;
  lastSyncedAt: number | null;
  onClose: () => void;
  onPushToCloud: (config: CrmSyncConfig) => Promise<boolean>;
  onPullFromCloud: (config: CrmSyncConfig) => Promise<boolean>;
  onClearConfig: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  config,
  isBusy,
  lastSyncedAt,
  onClose,
  onPushToCloud,
  onPullFromCloud,
  onClearConfig,
}) => {
  const [baseUrl, setBaseUrl] = useState(config.baseUrl);
  const [secretToken, setSecretToken] = useState(config.secretToken);
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setBaseUrl(config.baseUrl || 'https://crm.ridgewebstudio.com');
      setSecretToken(config.secretToken || '');
      setError(null);
    }
  }, [isOpen, config.baseUrl, config.secretToken]);

  if (!isOpen) return null;

  const validateAndBuildConfig = (): CrmSyncConfig | null => {
    const cleanUrl = normalizeCrmBaseUrl(baseUrl);
    const cleanToken = secretToken.trim();
    if (!cleanUrl) {
      setError('Enter your CRM Base URL (e.g., https://crm.ridgewebstudio.com).');
      return null;
    }
    if (!cleanToken) {
      setError('Enter your CRM Secret Token.');
      return null;
    }
    setError(null);
    return { baseUrl: cleanUrl, secretToken: cleanToken };
  };

  const handlePush = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextConfig = validateAndBuildConfig();
    if (!nextConfig) return;
    const ok = await onPushToCloud(nextConfig);
    if (ok) onClose();
  };

  const handlePull = async () => {
    const nextConfig = validateAndBuildConfig();
    if (!nextConfig) return;
    const ok = await onPullFromCloud(nextConfig);
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-sync-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl bg-[#10131C] border border-indigo-500/35 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-indigo-400" aria-hidden="true" />
            <h2
              id="cloud-sync-modal-title"
              className="font-display text-base font-semibold text-[#F1F5F9]"
            >
              Cloudflare CRM Sync
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="p-1.5 rounded-lg text-[#94A0B8] hover:text-white hover:bg-white/[0.06] disabled:opacity-50"
            aria-label="Close cloud sync modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePush} className="p-6 space-y-4">
          <p className="text-xs text-[#94A0B8] leading-relaxed">
            Sync your entire Command Center state with your Outreach Engine Pro
            Cloudflare endpoints (<span className="font-mono text-[#CBD5E1]">GET</span>{' '}
            &amp; <span className="font-mono text-[#CBD5E1]">POST</span>{' '}
            <span className="font-mono text-indigo-300">/api/command-center/data</span>
            ). If unavailable, changes remain safely stored in localStorage.
          </p>

          <div>
            <label
              htmlFor="crm-base-url"
              className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
            >
              CRM Base URL
            </label>
            <input
              id="crm-base-url"
              type="text"
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setError(null);
              }}
              placeholder="https://crm.ridgewebstudio.com"
              className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label
              htmlFor="crm-secret-token"
              className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
            >
              CRM Secret Token
            </label>
            <div className="relative">
              <input
                id="crm-secret-token"
                type={showToken ? 'text' : 'password'}
                value={secretToken}
                onChange={(e) => {
                  setSecretToken(e.target.value);
                  setError(null);
                }}
                placeholder="Paste your Bearer secret token..."
                autoFocus
                className="w-full rounded-lg bg-[#090B10] border border-white/12 pl-3.5 pr-10 py-2.5 text-sm font-mono text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-white"
                aria-label={showToken ? 'Hide secret token' : 'Show secret token'}
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {lastSyncedAt && (
            <p className="text-[11px] font-mono text-[#64748B]">
              Last synced: {new Date(lastSyncedAt).toLocaleString()}
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/[0.08]">
            {config.secretToken ? (
              <button
                type="button"
                onClick={() => {
                  onClearConfig();
                  onClose();
                }}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-300 hover:text-red-200 hover:bg-red-500/10 rounded-lg disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Disconnect
              </button>
            ) : (
              <span />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePull}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/12 bg-[#090B10] hover:border-white/25 text-[#E2E8F0] disabled:opacity-50 whitespace-nowrap"
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <DownloadCloud className="w-3.5 h-3.5 text-indigo-400" />
                )}
                Load (GET)
              </button>

              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-50 text-white whitespace-nowrap"
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                Save &amp; Sync (POST)
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
