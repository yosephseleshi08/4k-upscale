/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Layers, Settings, Sparkles } from 'lucide-react';
import { BatchWorkspace } from './components/BatchWorkspace';
import { ComparisonWorkspace } from './components/ComparisonWorkspace';
import { DropZone } from './components/DropZone';
import { SettingsModal } from './components/SettingsModal';
import type { OutputFormat, SharpnessPreset } from './services/localUpscaler';
import {
  loadSampleAsImageAsset,
  readFileAsImageAsset,
  upscaleImageTo4K,
} from './services/upscaleService';
import type {
  ImageAsset,
  SamplePreset,
  UpscalePhase,
  UpscaledResult,
  WorkspaceTab,
} from './types/upscaler';

const STORAGE_KEY_API = 'pixelboost_replicate_api_key';
const STORAGE_KEY_SIMULATE_ERR = 'pixelboost_simulate_error';
const STORAGE_KEY_CRM_URL = 'pixelboost_crm_base_url';
const STORAGE_KEY_CRM_TOKEN = 'pixelboost_crm_secret_token';

const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'tokyo-architecture',
    title: 'Tokyo Concrete Museum',
    category: 'Architecture',
    src: '/src/assets/images/sample_architecture_tokyo_1795962375565.jpg',
  },
  {
    id: 'vintage-camera',
    title: 'Rangefinder Camera',
    category: 'Product Macro',
    src: '/src/assets/images/sample_vintage_camera_1795962377025.jpg',
  },
  {
    id: 'alpine-landscape',
    title: 'Alpine Morning Mist',
    category: 'Landscape',
    src: '/src/assets/images/sample_alpine_landscape_1795962375480.jpg',
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('single');

  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY_API) || '';
    } catch {
      return '';
    }
  });

  const [simulateError, setSimulateError] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY_SIMULATE_ERR) === 'true';
    } catch {
      return false;
    }
  });

  const [crmBaseUrl, setCrmBaseUrl] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY_CRM_URL) || '';
    } catch {
      return '';
    }
  });

  const [crmSecretToken, setCrmSecretToken] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY_CRM_TOKEN) || '';
    } catch {
      return '';
    }
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [sourceAsset, setSourceAsset] = useState<ImageAsset | null>(null);
  const [upscaledResult, setUpscaledResult] = useState<UpscaledResult | null>(null);
  const [phase, setPhase] = useState<UpscalePhase>('idle');
  const [progressMessage, setProgressMessage] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [upscaleError, setUpscaleError] = useState<string | null>(null);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);
  const [faceEnhance, setFaceEnhance] = useState(false);
  const [sharpness, setSharpness] = useState<SharpnessPreset>('crisp');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('image/png');

  const abortControllerRef = useRef<AbortController | null>(null);
  const previousResultUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      previousResultUrlRef.current &&
      previousResultUrlRef.current !== upscaledResult?.url &&
      previousResultUrlRef.current.startsWith('blob:')
    ) {
      URL.revokeObjectURL(previousResultUrlRef.current);
    }
    previousResultUrlRef.current = upscaledResult?.url || null;
  }, [upscaledResult?.url]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (previousResultUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(previousResultUrlRef.current);
      }
    };
  }, []);

  const handleSaveSettings = (
    newKey: string,
    nextSimulateError: boolean,
    nextCrmUrl: string,
    nextCrmToken: string
  ) => {
    setApiKey(newKey);
    setSimulateError(nextSimulateError);
    setCrmBaseUrl(nextCrmUrl);
    setCrmSecretToken(nextCrmToken);
    try {
      if (newKey) {
        window.localStorage.setItem(STORAGE_KEY_API, newKey);
      } else {
        window.localStorage.removeItem(STORAGE_KEY_API);
      }
      window.localStorage.setItem(
        STORAGE_KEY_SIMULATE_ERR,
        nextSimulateError ? 'true' : 'false'
      );
      if (nextCrmUrl) {
        window.localStorage.setItem(STORAGE_KEY_CRM_URL, nextCrmUrl);
      } else {
        window.localStorage.removeItem(STORAGE_KEY_CRM_URL);
      }
      if (nextCrmToken) {
        window.localStorage.setItem(STORAGE_KEY_CRM_TOKEN, nextCrmToken);
      } else {
        window.localStorage.removeItem(STORAGE_KEY_CRM_TOKEN);
      }
    } catch {
      // Ignore storage quota or private-mode errors
    }
  };

  const handleFileSelected = async (file: File) => {
    abortControllerRef.current?.abort();
    setUploadError(null);
    setUpscaleError(null);

    try {
      const asset = await readFileAsImageAsset(file);
      setSourceAsset(asset);
      setUpscaledResult(null);
      setPhase('idle');
      setProgressMessage('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load image file.';
      setUploadError(msg);
    }
  };

  const handleSampleSelected = async (preset: SamplePreset) => {
    abortControllerRef.current?.abort();
    setUploadError(null);
    setUpscaleError(null);
    setLoadingSampleId(preset.id);

    try {
      const asset = await loadSampleAsImageAsset(preset.src, preset.title);
      setSourceAsset(asset);
      setUpscaledResult(null);
      setPhase('idle');
      setProgressMessage('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load sample image.';
      setUploadError(msg);
    } finally {
      setLoadingSampleId(null);
    }
  };

  const handleUpscale = async () => {
    if (!sourceAsset) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setUpscaleError(null);
    setPhase('uploading');
    setProgressMessage(
      apiKey ? 'Sending image to Replicate...' : 'Running Local GPU 4K Engine...'
    );

    try {
      const result = await upscaleImageTo4K(
        sourceAsset,
        {
          apiKey,
          faceEnhance,
          sharpness,
          outputFormat,
          simulateError,
        },
        (message) => {
          setPhase('processing');
          setProgressMessage(message);
        },
        controller.signal
      );

      setUpscaledResult(result);
      setPhase('succeeded');
      setProgressMessage('');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPhase(upscaledResult ? 'succeeded' : 'idle');
        setProgressMessage('');
        return;
      }

      const message =
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while upscaling.';
      setPhase('failed');
      setUpscaleError(message);
      setProgressMessage('');
    }
  };

  const handleCancelUpscale = () => {
    abortControllerRef.current?.abort();
    setPhase(upscaledResult ? 'succeeded' : 'idle');
    setProgressMessage('');
  };

  const handleResetAsset = () => {
    abortControllerRef.current?.abort();
    setSourceAsset(null);
    setUpscaledResult(null);
    setPhase('idle');
    setProgressMessage('');
    setUploadError(null);
    setUpscaleError(null);
  };

  const hasApiKey = apiKey.trim().length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0C10] text-[#F4F6FA]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0C10]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#workspace"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            PixelBoost
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A0B8]"
          >
            <button
              type="button"
              onClick={() => setActiveTab('single')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'single' ? 'text-white' : ''
              }`}
            >
              Single Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('batch')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'batch' ? 'text-white' : ''
              }`}
            >
              Batch Queue
            </button>
            <a
              href="#how-it-works"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              API Setup
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-white/12 bg-[#141821] hover:bg-[#1C2230] text-[#F4F6FA] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Settings className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
              {hasApiKey ? 'Replicate Active' : 'Free Local GPU'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main id="workspace" className="flex-1">
        <div className="max-w-[1200px] mx-auto px-6 py-10 md:py-12 space-y-8">
          {/* Editorial Workspace Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/[0.08] pb-8">
            <div className="space-y-3 max-w-2xl">
              <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#F4F6FA] [text-wrap:balance]">
                Free Unlimited 4K Image Upscaler
              </h1>
              <p className="text-sm md:text-base text-[#94A0B8] leading-relaxed">
                Upscale single photos or batches of 1,000+ PNG and JPG images to crisp 4K
                directly on your own GPU for $0 — no API key, credits, or rate limits
                needed.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A0B8] whitespace-nowrap shrink-0">
              <span>{hasApiKey ? 'Replicate Real-ESRGAN' : 'Local WebGL2 GPU · Free'}</span>
              <span aria-hidden="true">·</span>
              <span>Unlimited Images</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="text-blue-400 hover:text-blue-300 underline underline-offset-4 transition-colors"
              >
                {hasApiKey ? 'Change API key' : 'Optional Replicate key'}
              </button>
            </div>
          </div>

          {/* Workspace Mode Switcher: Single Image Studio vs Unlimited Batch Queue */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Upscaler workspace mode"
              className="inline-flex items-center p-1 rounded-xl bg-[#11141B] border border-white/[0.08]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'single'}
                onClick={() => setActiveTab('single')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'single'
                    ? 'bg-blue-600 text-white'
                    : 'text-[#94A0B8] hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Single Image Studio
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'batch'}
                onClick={() => setActiveTab('batch')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'batch'
                    ? 'bg-blue-600 text-white'
                    : 'text-[#94A0B8] hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Batch Queue (1,000+ Free)
              </button>
            </div>

            <span className="text-xs text-[#7D89A3]">
              {activeTab === 'batch'
                ? 'Select a folder or drop hundreds of PNG/JPG files at once'
                : 'Inspect side-by-side 4K sharpness before downloading'}
            </span>
          </div>

          {/* Active Tab Stage */}
          {activeTab === 'batch' ? (
            <BatchWorkspace
              crmBaseUrl={crmBaseUrl}
              crmSecretToken={crmSecretToken}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          ) : !sourceAsset ? (
            <DropZone
              onFileSelected={handleFileSelected}
              onSampleSelected={handleSampleSelected}
              samples={SAMPLE_PRESETS}
              errorMessage={uploadError}
              loadingSampleId={loadingSampleId}
            />
          ) : (
            <div className="space-y-4">
              {uploadError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
                >
                  {uploadError}
                </div>
              )}
              <ComparisonWorkspace
                sourceAsset={sourceAsset}
                upscaledResult={upscaledResult}
                phase={phase}
                progressMessage={progressMessage}
                errorMessage={upscaleError}
                hasApiKey={hasApiKey}
                faceEnhance={faceEnhance}
                sharpness={sharpness}
                outputFormat={outputFormat}
                onChangeSharpness={setSharpness}
                onChangeOutputFormat={setOutputFormat}
                onToggleFaceEnhance={() => setFaceEnhance((prev) => !prev)}
                onUpscale={handleUpscale}
                onCancelUpscale={handleCancelUpscale}
                onResetAsset={handleResetAsset}
                onReplaceFile={handleFileSelected}
                onOpenSettings={() => setIsSettingsOpen(true)}
              />
            </div>
          )}

          {/* Mechanism Workflow Summary */}
          <section
            id="how-it-works"
            aria-label="How PixelBoost works"
            className="pt-8 border-t border-white/[0.08]"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[#F4F6FA]">
                  01. Zero API Cost Forever
                </h2>
                <p className="text-sm text-[#94A0B8] leading-relaxed">
                  By default, PixelBoost runs a 16-tap Catmull-Rom bicubic and Contrast
                  Adaptive Sharpening shader directly on your GPU — zero API tokens or
                  paid credits needed.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[#F4F6FA]">
                  02. Built for 1,000+ Image Batches
                </h2>
                <p className="text-sm text-[#94A0B8] leading-relaxed">
                  Switch to Batch Queue to load an entire folder of PNG or JPG images,
                  stream outputs directly to a folder or chunked ZIP archives, and pause
                  anytime.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[#F4F6FA]">
                  03. Optional Cloud AI
                </h2>
                <p className="text-sm text-[#94A0B8] leading-relaxed">
                  If you ever obtain a Replicate API key later, paste it into API Settings
                  to optionally route hero photos through Real-ESRGAN on cloud GPUs.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-white/[0.08] py-6">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#7D89A3]">
          <span>PixelBoost · Free Local GPU &amp; Cloud 4K Upscaling Studio</span>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="hover:text-[#E2E8F0] transition-colors"
          >
            API Settings
          </button>
        </div>
      </footer>

      <SettingsModal
        isOpen={isSettingsOpen}
        initialApiKey={apiKey}
        initialSimulateError={simulateError}
        initialCrmBaseUrl={crmBaseUrl}
        initialCrmSecretToken={crmSecretToken}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
