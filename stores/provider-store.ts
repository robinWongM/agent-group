'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { generateShortId } from '@/lib/utils';
import type { LlmProviderConfig, ProviderModelOption } from '@/lib/types';

interface ProviderStore {
  providers: LlmProviderConfig[];
  addProvider: () => LlmProviderConfig;
  updateProvider: (providerId: string, updates: Partial<Omit<LlmProviderConfig, 'id'>>) => void;
  deleteProvider: (providerId: string) => void;
  setProviderModels: (providerId: string, models: ProviderModelOption[]) => void;
  setProviderApiKey: (providerId: string, encryptedApiKey: string | null) => void;
  setDefaultModel: (providerId: string, modelId: string | null) => void;
  getProviderById: (providerId: string | null | undefined) => LlmProviderConfig | undefined;
}

const createEmptyProvider = (index: number): LlmProviderConfig => {
  const now = Date.now();
  return {
    id: generateShortId(),
    name: `Provider ${index + 1}`,
    baseUrl: '',
    sdkPackage: 'openai-compatible',
    encryptedApiKey: null,
    models: [],
    defaultModelId: null,
    createdAt: now,
    updatedAt: now,
  };
};

export const useProviderStore = create<ProviderStore>()(
  persist(
    (set, get) => ({
      providers: [],
      addProvider: () => {
        const { providers } = get();
        const newProvider = createEmptyProvider(providers.length);
        set({ providers: [...providers, newProvider] });
        return newProvider;
      },
      updateProvider: (providerId, updates) => {
        set((state) => ({
          providers: state.providers.map((provider) =>
            provider.id === providerId
              ? {
                  ...provider,
                  ...updates,
                  updatedAt: Date.now(),
                }
              : provider
          ),
        }));
      },
      deleteProvider: (providerId) => {
        set((state) => ({
          providers: state.providers.filter((provider) => provider.id !== providerId),
        }));
      },
      setProviderModels: (providerId, models) => {
        set((state) => ({
          providers: state.providers.map((provider) =>
            provider.id === providerId
              ? {
                  ...provider,
                  models,
                  updatedAt: Date.now(),
                }
              : provider
          ),
        }));
      },
      setProviderApiKey: (providerId, encryptedApiKey) => {
        set((state) => ({
          providers: state.providers.map((provider) =>
            provider.id === providerId
              ? {
                  ...provider,
                  encryptedApiKey,
                  updatedAt: Date.now(),
                }
              : provider
          ),
        }));
      },
      setDefaultModel: (providerId, modelId) => {
        set((state) => ({
          providers: state.providers.map((provider) =>
            provider.id === providerId
              ? {
                  ...provider,
                  defaultModelId: modelId,
                  updatedAt: Date.now(),
                }
              : provider
          ),
        }));
      },
      getProviderById: (providerId) => {
        if (!providerId) return undefined;
        return get().providers.find((provider) => provider.id === providerId);
      },
    }),
    {
      name: 'agent-provider-storage',
      partialize: (state) => ({
        providers: state.providers,
      }),
    }
  )
);

