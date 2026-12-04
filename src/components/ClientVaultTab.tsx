import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  FileText,
  Globe,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatShortDate, sanitizeExternalUrl } from '../services/storage';
import type { ClientStatus, ClientVaultItem } from '../types/workspace';

interface ClientVaultTabProps {
  clients: ClientVaultItem[];
  onAddClient: (data: Omit<ClientVaultItem, 'id' | 'createdAt'>) => void;
  onUpdateClient: (client: ClientVaultItem) => void;
  onDeleteClient: (id: string) => void;
}

const STATUS_META: Record<ClientStatus, { label: string; colorClass: string }> = {
  onboarding: { label: 'Onboarding', colorClass: 'text-amber-300' },
  active: { label: 'Active Build', colorClass: 'text-indigo-300' },
  launched: { label: 'Launched', colorClass: 'text-emerald-400' },
  paused: { label: 'Paused', colorClass: 'text-[#64748B]' },
};

function extractHexColors(raw: string): string[] {
  const matches = raw.match(/#[0-9a-fA-F]{3,8}\b/g);
  return matches ? Array.from(new Set(matches)).slice(0, 6) : [];
}

export const ClientVaultTab: React.FC<ClientVaultTabProps> = ({
  clients,
  onAddClient,
  onUpdateClient,
  onDeleteClient,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientStatus>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientVaultItem | null>(null);

  const [restaurantName, setRestaurantName] = useState('');
  const [contactName, setContactName] = useState('');
  const [status, setStatus] = useState<ClientStatus>('active');
  const [brandColors, setBrandColors] = useState('');
  const [menuPdfUrl, setMenuPdfUrl] = useState('');
  const [domainNotes, setDomainNotes] = useState('');
  const [deliveryLinks, setDeliveryLinks] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.restaurantName.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q) ||
        c.domainNotes.toLowerCase().includes(q) ||
        c.liveUrl.toLowerCase().includes(q)
      );
    });
  }, [clients, statusFilter, searchQuery]);

  const openNewModal = () => {
    setEditingClient(null);
    setRestaurantName('');
    setContactName('');
    setStatus('onboarding');
    setBrandColors('#111318, #D4A373, #FFFFFF');
    setMenuPdfUrl('');
    setDomainNotes('');
    setDeliveryLinks('');
    setLiveUrl('');
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (client: ClientVaultItem) => {
    setEditingClient(client);
    setRestaurantName(client.restaurantName);
    setContactName(client.contactName);
    setStatus(client.status);
    setBrandColors(client.brandColors);
    setMenuPdfUrl(client.menuPdfUrl);
    setDomainNotes(client.domainNotes);
    setDeliveryLinks(client.deliveryLinks);
    setLiveUrl(client.liveUrl);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = restaurantName.trim();
    if (!cleanName) {
      setModalError('Enter a restaurant or client name.');
      return;
    }

    const payload: Omit<ClientVaultItem, 'id' | 'createdAt'> = {
      restaurantName: cleanName,
      contactName: contactName.trim(),
      status,
      brandColors: brandColors.trim(),
      menuPdfUrl: sanitizeExternalUrl(menuPdfUrl),
      domainNotes: domainNotes.trim(),
      deliveryLinks: deliveryLinks.trim(),
      liveUrl: sanitizeExternalUrl(liveUrl),
    };

    if (editingClient) {
      onUpdateClient({
        ...editingClient,
        ...payload,
      });
    } else {
      onAddClient(payload);
    }

    setIsModalOpen(false);
    setEditingClient(null);
    setModalError(null);
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurants, owners, or domains..."
              aria-label="Search client vault"
              className="w-full rounded-lg bg-[#10131C] border border-white/[0.08] pl-9 pr-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div
            role="group"
            aria-label="Filter clients by status"
            className="inline-flex items-center p-1 rounded-lg bg-[#10131C] border border-white/[0.08]"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'onboarding', label: 'Onboarding' },
                { id: 'active', label: 'Active' },
                { id: 'launched', label: 'Launched' },
                { id: 'paused', label: 'Paused' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === opt.id
                    ? 'bg-[#1B2030] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Restaurant Client
        </button>
      </div>

      {/* Client Folders Grid */}
      {filteredClients.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/12 bg-[#10131C] p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#F1F5F9]">
            {clients.length === 0
              ? 'Your Client Vault is empty'
              : 'No clients match this filter'}
          </p>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Store each paying restaurant’s Menu PDFs, brand hex colors, domain registrar
            notes, delivery links, and live site URL in one place.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {filteredClients.map((client) => {
            const swatches = extractHexColors(client.brandColors);
            const statusMeta = STATUS_META[client.status];

            return (
              <article
                key={client.id}
                onClick={() => openEditModal(client)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openEditModal(client);
                  }
                }}
                className="rounded-xl border border-white/[0.08] bg-[#10131C] hover:border-indigo-500/40 p-5 space-y-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#64748B]">
                      <span className={statusMeta.colorClass}>{statusMeta.label}</span>
                      {client.contactName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#94A3B8] truncate">
                            {client.contactName}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatShortDate(client.createdAt)}</span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#F1F5F9] tracking-tight">
                      {client.restaurantName}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteClient(client.id);
                    }}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                    aria-label={`Delete "${client.restaurantName}"`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Brand Colors Row */}
                {client.brandColors && (
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="text-[#64748B]">Brand Colors:</span>
                    <div className="flex items-center gap-1.5">
                      {swatches.map((hex) => (
                        <span
                          key={hex}
                          title={hex}
                          className="w-4 h-4 rounded border border-white/20 shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[#CBD5E1]">{client.brandColors}</span>
                  </div>
                )}

                {/* Details Grid */}
                <div className="space-y-2.5 text-xs border-t border-white/[0.06] pt-3.5">
                  {client.domainNotes && (
                    <div className="space-y-0.5">
                      <span className="text-[#64748B] block">Domain & DNS Notes</span>
                      <p className="text-[#CBD5E1] leading-relaxed whitespace-pre-wrap">
                        {client.domainNotes}
                      </p>
                    </div>
                  )}

                  {client.deliveryLinks && (
                    <div className="space-y-0.5">
                      <span className="text-[#64748B] block">
                        Delivery & Reservation Links
                      </span>
                      <p className="text-[#CBD5E1] font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all">
                        {client.deliveryLinks}
                      </p>
                    </div>
                  )}
                </div>

                {/* Action Links Footer */}
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/[0.06]">
                  {client.menuPdfUrl && (
                    <a
                      href={sanitizeExternalUrl(client.menuPdfUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090B10] border border-white/10 hover:border-indigo-500/40 text-xs font-medium text-[#E2E8F0] transition-colors whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      Menu PDF
                      <ExternalLink className="w-3 h-3 text-[#64748B]" />
                    </a>
                  )}

                  {client.liveUrl && (
                    <a
                      href={sanitizeExternalUrl(client.liveUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/15 border border-indigo-500/35 hover:bg-indigo-600/25 text-xs font-medium text-indigo-200 transition-colors whitespace-nowrap"
                    >
                      <Globe className="w-3.5 h-3.5 text-indigo-300" />
                      Live Website
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  {!client.menuPdfUrl && !client.liveUrl && (
                    <span className="text-[11px] text-[#64748B]">
                      Click card to attach Menu PDF or Live URL
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Client Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="w-full max-w-xl rounded-xl bg-[#10131C] border border-white/12 shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2
                id="client-modal-title"
                className="font-display text-base font-semibold text-[#F1F5F9]"
              >
                {editingClient ? 'Edit Client Folder' : 'New Restaurant Client'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
                aria-label="Close client modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="client-restaurant-name"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Restaurant Name
                  </label>
                  <input
                    id="client-restaurant-name"
                    type="text"
                    value={restaurantName}
                    onChange={(e) => {
                      setRestaurantName(e.target.value);
                      setModalError(null);
                    }}
                    placeholder="e.g., Osteria Bella Notte"
                    autoFocus
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="client-contact-name"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Primary Contact
                  </label>
                  <input
                    id="client-contact-name"
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="e.g., Marco Rossi (Owner)"
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="client-status"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Engagement Status
                  </label>
                  <select
                    id="client-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ClientStatus)}
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3 py-2 text-sm text-[#F1F5F9] focus:outline-none focus:border-indigo-500"
                  >
                    <option value="onboarding">Onboarding</option>
                    <option value="active">Active Build</option>
                    <option value="launched">Launched</option>
                    <option value="paused">Paused</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="client-brand-colors"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Brand Colors (Hex codes)
                  </label>
                  <input
                    id="client-brand-colors"
                    type="text"
                    value={brandColors}
                    onChange={(e) => setBrandColors(e.target.value)}
                    placeholder="#161311, #D4A373, #F8F4EE"
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm font-mono text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="client-menu-pdf"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Menu PDF Link
                  </label>
                  <input
                    id="client-menu-pdf"
                    type="text"
                    value={menuPdfUrl}
                    onChange={(e) => setMenuPdfUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm font-mono text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="client-live-url"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Live Website URL
                  </label>
                  <input
                    id="client-live-url"
                    type="text"
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                    placeholder="https://restaurantdomain.com"
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm font-mono text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="client-domain-notes"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Domain & Registrar Notes
                </label>
                <textarea
                  id="client-domain-notes"
                  rows={2}
                  value={domainNotes}
                  onChange={(e) => setDomainNotes(e.target.value)}
                  placeholder="Cloudflare / GoDaddy registrar access, DNS records, renewal notes..."
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="client-delivery-links"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Delivery & Booking Links (Toast, DoorDash, Resy, etc.)
                </label>
                <textarea
                  id="client-delivery-links"
                  rows={2}
                  value={deliveryLinks}
                  onChange={(e) => setDeliveryLinks(e.target.value)}
                  placeholder="Toast: https://...\nResy: https://..."
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm font-mono text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 resize-y"
                />
              </div>

              {modalError && (
                <p role="alert" className="text-xs text-red-400">
                  {modalError}
                </p>
              )}

              <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-white/[0.08]">
                {editingClient ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteClient(editingClient.id);
                      setIsModalOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-300 hover:text-red-200 hover:bg-red-500/10 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                  >
                    {editingClient ? 'Save Changes' : 'Save Client'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
