import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, Send, Settings, X } from 'lucide-react';

interface LeadIdModalProps {
  isOpen: boolean;
  filename: string;
  hasCrmBaseUrl: boolean;
  isSending: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (leadId: string) => void;
  onOpenSettings: () => void;
}

export const LeadIdModal: React.FC<LeadIdModalProps> = ({
  isOpen,
  filename,
  hasCrmBaseUrl,
  isSending,
  errorMessage,
  onClose,
  onSubmit,
  onOpenSettings,
}) => {
  const [leadId, setLeadId] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLeadId('');
      setValidationError(null);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSending, onClose]);

  if (!isOpen) return null;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = leadId.trim();
    if (!trimmed) {
      setValidationError('Enter a Lead ID (e.g., IG-5, CM-12).');
      return;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
      setValidationError('Lead ID can only contain letters, numbers, hyphens, dots, and underscores.');
      return;
    }
    setValidationError(null);
    onSubmit(trimmed);
  };

  const activeError = validationError || errorMessage;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-id-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSending) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-[#11141B] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-purple-400 shrink-0" aria-hidden="true" />
            <h2
              id="lead-id-modal-title"
              className="text-sm font-semibold text-[#F4F6FA] tracking-tight"
            >
              Send 4K Evidence to CRM
            </h2>
          </div>
          <button
            type="button"
            disabled={isSending}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A0B8] hover:text-white hover:bg-white/[0.06] disabled:opacity-45 transition-colors"
            aria-label="Close Lead ID prompt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs text-[#94A0B8] truncate">
              File: <span className="text-[#E2E8F0] font-medium">{filename}</span>
            </p>
            <label
              htmlFor="crm-lead-id-input"
              className="block text-sm font-medium text-[#F4F6FA]"
            >
              Enter Lead ID (e.g., IG-5, CM-12)
            </label>
            <input
              ref={inputRef}
              id="crm-lead-id-input"
              type="text"
              value={leadId}
              disabled={isSending}
              onChange={(e) => {
                setLeadId(e.target.value);
                setValidationError(null);
              }}
              placeholder="IG-5"
              autoComplete="off"
              className="w-full rounded-lg bg-[#0A0C10] border border-white/15 px-3.5 py-2.5 text-sm font-mono text-[#F4F6FA] placeholder:text-[#5B6478] focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
            />
          </div>

          {!hasCrmBaseUrl && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 flex items-center justify-between gap-3">
              <span className="text-xs text-amber-200">
                CRM Base URL is not set yet.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded bg-white/10 hover:bg-white/15 text-white whitespace-nowrap shrink-0"
              >
                <Settings className="w-3 h-3" />
                Open Settings
              </button>
            </div>
          )}

          {activeError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-xs text-red-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{activeError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSending}
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSending || !hasCrmBaseUrl}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
            >
              {isSending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  Send Evidence
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
