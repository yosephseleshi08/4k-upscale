import type {
  ChecklistItem,
  ClientVaultItem,
  KanbanTask,
  SopChecklist,
  SwipeNote,
  TemplateSnippet,
  WorkspaceSnapshot,
} from '../types/workspace';

export const STORAGE_KEYS = {
  CHECKLIST: 'ridge_kb_checklist_v2',
  SWIPE_FILE: 'ridge_kb_swipe_file_v2',
  KANBAN: 'ridge_kb_kanban_v2',
  SOPS: 'ridge_kb_sops_v2',
  CLIENTS: 'ridge_kb_clients_v2',
  TEMPLATES: 'ridge_kb_templates_v2',
  ACTIVE_TAB: 'ridge_kb_active_tab_v2',
} as const;

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  {
    id: 'chk-1',
    title: 'Have we defined our ideal restaurant customers?',
    description:
      'Narrow down target venue type (independent bistros, multi-location hospitality groups, specialty cafes), average check size, and current booking/ordering bottlenecks before sending cold outreach.',
    tags: ['Positioning', 'ICP'],
    finalDecision:
      'Target independent neighborhood bistros & upscale casual restaurants (1–4 locations) with strong food photography but outdated mobile websites or PDF-only menus.',
    completed: true,
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'chk-2',
    title: 'What is our core "Before vs. After" offer for local businesses?',
    description:
      'Document the exact deliverables in our 14-day website sprint: mobile-first menu & reservation flow, Google Business Profile optimization, and custom photography direction.',
    tags: ['Positioning', 'Pricing'],
    finalDecision:
      '14-Day Restaurant Web Relaunch: Mobile menu rebuild + direct reservation link + Google Business refresh for a flat sprint fee.',
    completed: true,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'chk-3',
    title: 'How are we pricing retainers vs. one-time studio builds?',
    description:
      'Validate whether hosting, monthly menu/promo updates, and local SEO monitoring should be bundled into a $299/mo care plan or sold as an optional add-on after launch.',
    tags: ['Pricing'],
    finalDecision: '',
    completed: false,
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'chk-4',
    title: 'What is our standard client MSA & IP ownership clause?',
    description:
      'Confirm deposit terms (50% upfront / 50% pre-launch), revision cap (2 rounds), and domain registrar ownership handoff checklist.',
    tags: ['Legal'],
    finalDecision: '',
    completed: false,
    createdAt: Date.now() - 43200000,
  },
  {
    id: 'chk-5',
    title: 'Which hosting & CMS stack will we standardize across all restaurant builds?',
    description:
      'Compare Cloudflare Pages + lightweight JSON/CMS menu editor vs. Astro + Sanity for zero-maintenance client edits.',
    tags: ['Tech Stack'],
    finalDecision: '',
    completed: false,
    createdAt: Date.now() - 14400000,
  },
];

export const DEFAULT_SWIPE_NOTES: SwipeNote[] = [
  {
    id: 'swp-1',
    text: 'Editorial restaurant hero layout: deep espresso dark canvas paired with high-contrast serif display type and warm overhead plating photography on the right. Clean single-row header with "Book Now" action.',
    sourceUrl: 'https://ridgewebstudio.com',
    tags: ['Hero Section', 'Fine Dining'],
    imageDataUrl: '/src/assets/images/swipe_bistro_hero_1796380391812.jpg',
    imageName: 'bistro-hero-reference.jpg',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'swp-2',
    text: 'Bento grid agency showcase structure: obsidian dark surface, subtle 1px borders, and high-intent indigo-violet primary CTA. Great pacing between recent project preview, services strip, and client quote.',
    sourceUrl: 'https://ridgewebstudio.com/work',
    tags: ['Agency Grid', 'Mobile CTA'],
    imageDataUrl: '/src/assets/images/swipe_agency_layout_1796380392664.jpg',
    imageName: 'agency-bento-reference.jpg',
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'swp-3',
    text: 'Cold DM opener angle: "Hey [Name], checked out [Venue] on mobile and noticed your menu opens as a pinched PDF—mocked up a fast tap-friendly hero concept for you if you want to take a peek."',
    sourceUrl: '',
    tags: ['Cold Outreach', 'Menu Layout'],
    createdAt: Date.now() - 21600000,
  },
];

export const DEFAULT_KANBAN_TASKS: KanbanTask[] = [
  {
    id: 'tsk-1',
    title: 'Buy Cursor AI',
    notes: 'Upgrade workspace tooling for faster client landing page builds.',
    column: 'done',
    priority: 'high',
    category: 'internal_agency',
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'tsk-2',
    title: 'Design Website Hero',
    notes: 'Craft dark obsidian hero section for Ridge Creative Web Studio.',
    column: 'in_progress',
    priority: 'high',
    category: 'internal_agency',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'tsk-3',
    title: 'Write 5 Cold DMs',
    notes: 'Personalize outreach messages for 5 local hospitality founders.',
    column: 'in_progress',
    priority: 'medium',
    category: 'internal_agency',
    createdAt: Date.now() - 43200000,
  },
  {
    id: 'tsk-4',
    title: 'Collect Updated Dinner Menu PDF',
    notes: 'Waiting on owner to email seasonal autumn menu PDF & wine list.',
    column: 'blocked',
    priority: 'high',
    category: 'client_work',
    createdAt: Date.now() - 28800000,
  },
  {
    id: 'tsk-5',
    title: 'Publish Restaurant Case Study',
    notes: 'Export before/after mobile speed metrics and desktop screenshots.',
    column: 'backlog',
    priority: 'medium',
    category: 'internal_agency',
    createdAt: Date.now() - 21600000,
  },
];

export const DEFAULT_SOPS: SopChecklist[] = [
  {
    id: 'sop-1',
    title: '5-Minute Mockup SOP',
    category: 'Outreach Prep',
    steps: [
      { id: 's1-1', text: 'Capture prospect restaurant logo & 3 best dish photos from Instagram', done: true },
      { id: 's1-2', text: 'Audit mobile menu UX and reservation friction in 60 seconds', done: true },
      { id: 's1-3', text: 'Swap hero copy + dish shot into Ridge restaurant template', done: false },
      { id: 's1-4', text: 'Upscale hero preview screenshot & attach to cold DM / Loom', done: false },
    ],
    createdAt: Date.now() - 86400000 * 4,
  },
  {
    id: 'sop-2',
    title: 'Client Onboarding',
    category: 'Delivery',
    steps: [
      { id: 's2-1', text: 'Send invoice (50% kickoff deposit) & signed sprint agreement', done: true },
      { id: 's2-2', text: 'Create dedicated Client Vault folder & collect brand hex colors', done: false },
      { id: 's2-3', text: 'Collect latest Dinner, Lunch, and Drinks Menu PDFs', done: false },
      { id: 's2-4', text: 'Request delegate access to domain registrar (Cloudflare / GoDaddy)', done: false },
    ],
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'sop-3',
    title: 'Pre-Launch QA',
    category: 'Launch',
    steps: [
      { id: 's3-1', text: 'Verify mobile tap targets on Menu tabs & Reserve Table CTA', done: false },
      { id: 's3-2', text: 'Test OpenTable / Resy / Toast delivery links in incognito mode', done: false },
      { id: 's3-3', text: 'Verify SSL certificate, 301 www redirect, and OG social preview card', done: false },
      { id: 's3-4', text: 'Run Lighthouse mobile audit (target 95+ Performance & SEO)', done: false },
    ],
    createdAt: Date.now() - 86400000,
  },
];

export const DEFAULT_CLIENTS: ClientVaultItem[] = [
  {
    id: 'cli-1',
    restaurantName: "Osteria Bella Notte",
    contactName: 'Marco Rossi (Owner)',
    status: 'active',
    brandColors: '#161311, #D4A373, #F8F4EE',
    menuPdfUrl: 'https://drive.google.com/example-osteriamenu',
    domainNotes: 'Domain registered on Cloudflare. Awaiting final CNAME cutover after dinner menu sign-off.',
    deliveryLinks: 'Toast: https://order.toasttab.com/osteria-bella\nResy: https://resy.com/cities/osteria-bella',
    liveUrl: 'https://osteriabellanotte.example.com',
    createdAt: Date.now() - 86400000 * 5,
  },
  {
    id: 'cli-2',
    restaurantName: 'Kuro Ramen House',
    contactName: 'Kenji Sato (GM)',
    status: 'onboarding',
    brandColors: '#0B0D12, #E63946, #F1FAEE',
    menuPdfUrl: 'https://drive.google.com/example-kuroramen-pdf',
    domainNotes: 'Needs transfer from GoDaddy to Cloudflare DNS before launch week.',
    deliveryLinks: 'UberEats & DoorDash store links stored in Drive asset folder.',
    liveUrl: '',
    createdAt: Date.now() - 86400000 * 2,
  },
];

export const DEFAULT_TEMPLATES: TemplateSnippet[] = [
  {
    id: 'tpl-1',
    title: 'Cold Instagram DM — Mobile Menu Mockup',
    category: 'outreach_scripts',
    content: `Hey [First Name] — big fan of what you're doing at [Restaurant Name].

I noticed on mobile your menu currently opens as a zoomed-out PDF, so I took 5 minutes to mock up a clean, tap-friendly mobile hero + reservation flow for [Restaurant Name].

Want me to send the preview screenshot over? No strings attached.`,
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'tpl-2',
    title: '48-Hour Polite Follow-Up',
    category: 'follow_up',
    content: `Hey [First Name], just bumping this in case my mockup got buried during weekend dinner service.

Happy to drop the Figma link right here so you can check it out on your phone whenever you have 30 seconds.`,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'tpl-3',
    title: 'Kickoff Onboarding Questions Email',
    category: 'onboarding_questions',
    content: `Welcome to Ridge Creative Web Studio! To kick off your 14-day build, could you reply with:
1. Your latest Dinner / Lunch / Drink menus (PDF or Google Doc)
2. Your reservation & online ordering links (Resy, OpenTable, Toast, etc.)
3. High-res food & interior photos (or Google Drive link)
4. Where your domain is registered (Cloudflare, GoDaddy, Namecheap)

Once received, we'll share your staging link within 5 business days.`,
    createdAt: Date.now() - 86400000,
  },
];

export function formatShortDate(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(timestamp));
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, or GIF).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unable to read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  if (dataUrl.length < 220_000) {
    return dataUrl;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode uploaded image.'));
    el.src = dataUrl;
  });

  const maxDimension = 1100;
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL('image/jpeg', 0.78);
}

export function downloadJsonBackup(snapshot: WorkspaceSnapshot): void {
  const exportData: WorkspaceSnapshot = {
    ...snapshot,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ridge-command-center-backup-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
