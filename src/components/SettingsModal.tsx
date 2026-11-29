import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  X,
} from 'lucide-react';
import { verifyReplicateKey } from '../services/upscaleService';

interface SettingsModalProps {
  isOpen: boolean;
  initialApiKey: string;
  initialSimulateError: boolean;
  initialCrmBaseUrl: string;
  initialCrmSecretToken: string;
  onClose: () => void;
  onSave: (
    apiKey: string,
    simulateError: boolean,
    crmBaseUrl: string,
    crmSecretToken: string
  ) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  initialApiKey,
  initialSimulateError,
  initialCrmBaseUrl,
  initialCrmSecretToken,
  onClose,
  onSave,
}) => {
  const [draftKey, setDraftKey] = useState(initialApiKey);
  const [simulateError, setSimulateError] = useState(initialSimulateError);
  const [crmBaseUrl, setCrmBaseUrl] = useState(initialCrmBaseUrl);
  const [crmSecretToken, setCrmSecretToken] = useState(initialCrmSecretToken);

  const [showKey, setShowKey] = useState(false);
  const [showCrmToken, setShowCrmToken] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftKey(initialApiKey);
      setSimulateError(initialSimulateError);
      setCrmBaseUrl(initialCrmBaseUrl);
      setCrmSecretToken(initialCrmSecretToken);
      setVerifyFeedback(null);
      setShowKey(false);
      setShowCrmToken(false);
    }
  }, [
    isOpen,
    initialApiKey,
    initialSimulateError,
    initialCrmBaseUrl,
    initialCrmSecretToken,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleVerify = async () => {
    const trimmed = draftKey.trim();
    if (!trimmed) {
      setVerifyFeedback({
        type: 'error',
        message: 'Paste a Replicate API key first to verify.',
      });
      return;
    }

    setVerifying(true);
    setVerifyFeedback(null);
    try {
      const result = await verifyReplicateKey(trimmed);
      if (result.valid) {
        setVerifyFeedback({
          type: 'success',
          message: `Connected to Replicate (${result.username || 'Verified'}).`,
        });
      } else {
        setVerifyFeedback({
          type: 'error',
          message: result.error || 'Invalid Replicate API key.',
        });
      }
    } catch {
      setVerifyFeedback({
        type: 'error',
        message: 'Network error while verifying key.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      draftKey.trim(),
      simulateError,
      crmBaseUrl.trim().replace(/\/+$/, ''),
      crmSecretToken.trim()
    );
    onClose();
  };

  const handleUseDemoMode = () => {
    setDraftKey('');
    setVerifyFeedback(null);
    onSave(
      '',
      simulateError,
      crmBaseUrl.trim().replace(/\/+$/, ''),
      crmSecretToken.trim()
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl bg-[#11141B] border border-white/10 shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
            <h2
              id="settings-modal-title"
              className="text-base font-semibold text-[#F4F6FA] tracking-tight"
            >
              API &amp; CRM Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#94A0B8] hover:text-white hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            aria-label="Close settings modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Replicate API Section */}
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="replicate-api-key"
                  className="text-sm font-medium text-[#E2E8F0]"
                >
                  Replicate API Key (Optional)
                </label>
                <span className="text-xs text-[#94A0B8]">
                  {draftKey.trim() ? 'Live Replicate Mode' : 'Free Local GPU Active'}
                </span>
              </div>

              <div className="relative flex items-center">
                <input
                  id="replicate-api-key"
                  type={showKey ? 'text' : 'password'}
                  value={draftKey}
                  onChange={(e) => {
                    setDraftKey(e.target.value);
                    setVerifyFeedback(null);
                  }}
                  placeholder="r8_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-lg bg-[#0A0C10] border border-white/12 px-3.5 py-2.5 pr-11 text-sm font-mono text-[#F4F6FA] placeholder:text-[#5B6478] focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="absolute right-2 px-2 py-1 text-xs text-[#94A0B8] hover:text-white rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <p className="text-xs text-[#94A0B8] leading-relaxed">
                Leave blank to use PixelBoost&apos;s{' '}
                <span className="text-[#E2E8F0] font-medium">Free Unlimited Local GPU Engine</span>{' '}
                for 1 or 1,000+ images directly in your browser.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleVerify}
                disabled={verifying || !draftKey.trim()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/12 bg-white/[0.04] text-[#E2E8F0] hover:bg-white/[0.08] disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Verify Key
              </button>

              {verifyFeedback && (
                <div
                  className={`flex items-center gap-1.5 text-xs ${
                    verifyFeedback.type === 'success' ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {verifyFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{verifyFeedback.message}</span>
                </div>
              )}
            </div>
          </div>

          {/* CRM Integration Section */}
          <div className="pt-5 border-t border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-purple-400 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#F4F6FA]">CRM Integration</h3>
              </div>
              <span className="text-xs text-[#94A0B8]">Outreach Engine Pro</span>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="crm-base-url"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  CRM Base URL
                </label>
                <input
                  id="crm-base-url"
                  type="url"
                  value={crmBaseUrl}
                  onChange={(e) => setCrmBaseUrl(e.target.value)}
                  placeholder="https://crm.ridgewebstudio.com"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-lg bg-[#0A0C10] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-[#F4F6FA] placeholder:text-[#5B6478] focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="crm-secret-token"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  CRM Secret Token
                </label>
                <div className="relative flex items-center">
                  <input
                    id="crm-secret-token"
                    type={showCrmToken ? 'text' : 'password'}
                    value={crmSecretToken}
                    onChange={(e) => setCrmSecretToken(e.target.value)}
                    placeholder="Enter Bearer token"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-lg bg-[#0A0C10] border border-white/12 px-3.5 py-2.5 pr-11 text-sm font-mono text-[#F4F6FA] placeholder:text-[#5B6478] focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCrmToken((prev) => !prev)}
                    className="absolute right-2 px-2 py-1 text-xs text-[#94A0B8] hover:text-white rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                    aria-label={showCrmToken ? 'Hide CRM token' : 'Show CRM token'}
                  >
                    {showCrmToken ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <p className="text-xs text-[#94A0B8] leading-relaxed">
              Sends upscaled 4K evidence images via{' '}
              <span className="font-mono text-[#CBD5E1]">
                POST /api/leads/[id]/evidence
              </span>{' '}
              as <span className="font-mono text-[#CBD5E1]">multipart/form-data</span>.
            </p>
          </div>

          {/* Testing Toggle */}
          <div className="pt-4 border-t border-white/[0.08]">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={simulateError}
                onChange={(e) => setSimulateError(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#0A0C10] text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs text-[#94A0B8] leading-relaxed">
                <span className="block font-medium text-[#E2E8F0]">
                  Simulate failed API request (Testing)
                </span>
                Trigger a simulated upstream worker error when upscaling without a key to
                inspect error handling.
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={handleUseDemoMode}
              className="px-3.5 py-2 text-xs font-medium text-[#94A0B8] hover:text-white rounded-lg hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Clear Replicate Key
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
