import type { ChecklistItem, KanbanTask, SwipeNote } from '../types/workspace';

export const STORAGE_KEYS = {
  CHECKLIST: 'ridge_kb_checklist_v1',
  SWIPE_FILE: 'ridge_kb_swipe_file_v1',
  KANBAN: 'ridge_kb_kanban_v1',
  ACTIVE_TAB: 'ridge_kb_active_tab_v1',
} as const;

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  {
    id: 'chk-1',
    title: 'Have we defined our ideal restaurant customers?',
    description:
      'Narrow down target venue type (independent bistros, multi-location hospitality groups, specialty cafes), average check size, and current booking/ordering bottlenecks before sending cold outreach.',
    completed: true,
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'chk-2',
    title: 'What is our core "Before vs. After" offer for local businesses?',
    description:
      'Document the exact deliverables in our 14-day website sprint: mobile-first menu & reservation flow, Google Business Profile optimization, and custom photography direction.',
    completed: true,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'chk-3',
    title: 'How are we pricing retainers vs. one-time studio builds?',
    description:
      'Validate whether hosting, monthly menu/promo updates, and local SEO monitoring should be bundled into a $299/mo care plan or sold as an optional add-on after launch.',
    completed: false,
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'chk-4',
    title: 'Which 3 case-study demos will live on the Ridge Creative homepage?',
    description:
      'Select three distinct visual niches (fine dining, boutique architecture, craft coffee roaster) and verify mobile Lighthouse scores stay above 95.',
    completed: false,
    createdAt: Date.now() - 43200000,
  },
  {
    id: 'chk-5',
    title: 'What proof asset converts best in cold Instagram & email DMs?',
    description:
      'Test a 45-second Loom teardown vs. a crisp redesigned hero mockup screenshot attached directly to the first touchpoint.',
    completed: false,
    createdAt: Date.now() - 14400000,
  },
];

export const DEFAULT_SWIPE_NOTES: SwipeNote[] = [
  {
    id: 'swp-1',
    text: 'Editorial restaurant hero layout: deep espresso dark canvas paired with high-contrast serif display type and warm overhead plating photography on the right. Clean single-row header with "Book Now" action.',
    imageDataUrl: '/src/assets/images/swipe_bistro_hero_1796380391812.jpg',
    imageName: 'bistro-hero-reference.jpg',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'swp-2',
    text: 'Bento grid agency showcase structure: obsidian dark surface, subtle 1px borders, and high-intent indigo-violet primary CTA. Great pacing between recent project preview, services strip, and client quote.',
    imageDataUrl: '/src/assets/images/swipe_agency_layout_1796380392664.jpg',
    imageName: 'agency-bento-reference.jpg',
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'swp-3',
    text: 'Cold DM opener angle: "Hey [Name], walked past [Venue] online and noticed your mobile menu opens as a pinched PDF—mocked up a fast tap-friendly hero concept for you if you want to take a peek."',
    createdAt: Date.now() - 21600000,
  },
];

export const DEFAULT_KANBAN_TASKS: KanbanTask[] = [
  {
    id: 'tsk-1',
    title: 'Buy Cursor AI',
    notes: 'Upgrade workspace tooling for faster client landing page builds.',
    column: 'done',
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'tsk-2',
    title: 'Design Website Hero',
    notes: 'Craft dark obsidian hero section for Ridge Creative Web Studio.',
    column: 'in_progress',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'tsk-3',
    title: 'Write 5 Cold DMs',
    notes: 'Personalize outreach messages for 5 local hospitality founders.',
    column: 'in_progress',
    createdAt: Date.now() - 43200000,
  },
  {
    id: 'tsk-4',
    title: 'Publish Restaurant Case Study',
    notes: 'Export before/after mobile speed metrics and desktop screenshots.',
    column: 'backlog',
    createdAt: Date.now() - 21600000,
  },
  {
    id: 'tsk-5',
    title: 'Set Up Client Onboarding Form',
    notes: 'Collect brand assets, domain registrar access, and copy notes.',
    column: 'backlog',
    createdAt: Date.now() - 7200000,
  },
];

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function formatShortDate(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(timestamp));
}

/**
 * Resize and compress uploaded screenshots cleanly so multiple Swipe File
 * images fit comfortably inside browser localStorage (~5 MB limit).
 */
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

  // If already compact (< 220 KB), keep original data URL crisp
  if (dataUrl.length < 300_000) {
    return dataUrl;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode uploaded image.'));
    el.src = dataUrl;
  });

  const maxDimension = 1280;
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

  return canvas.toDataURL('image/jpeg', 0.82);
}
