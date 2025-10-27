import { useState, useEffect, useMemo } from 'react';
import { Agent, AgentConfig, AgentModelSelection, SubAgentModelStrategy } from '@/lib/types';
import { useProviderStore } from '@/stores/provider-store';

export interface AgentConfigFormState {
  name: string;
  systemPrompt: string;
  providerId: string | null;
  modelId: string | null;
  subAgentStrategy: SubAgentModelStrategy;
  subAgentProviderId: string | null;
  subAgentModelId: string | null;
  subAgentPoolSelections: string[];
}

export function useAgentConfigForm(agent: Agent | null) {
  const [name, setName] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [providerId, setProviderId] = useState<string | null>(null);
  const [modelId, setModelId] = useState<string | null>(null);
  const [subAgentStrategy, setSubAgentStrategy] = useState<SubAgentModelStrategy>('inherit');
  const [subAgentProviderId, setSubAgentProviderId] = useState<string | null>(null);
  const [subAgentModelId, setSubAgentModelId] = useState<string | null>(null);
  const [subAgentPoolSelections, setSubAgentPoolSelections] = useState<string[]>([]);

  const providers = useProviderStore((state) => state.providers);

  const allModelOptions = useMemo(() => {
    return providers.flatMap((provider) =>
      provider.models
        .filter((model) => model.modelId.trim().length > 0)
        .map((model) => ({
          key: `${provider.id}::${model.modelId}`,
          providerId: provider.id,
          modelId: model.modelId,
          label: model.label || model.modelId,
          providerLabel: provider.name || 'Provider',
        }))
    );
  }, [providers]);

  const selectedProvider = providerId
    ? providers.find((provider) => provider.id === providerId)
    : undefined;
  const availableModels = selectedProvider
    ? selectedProvider.models.filter((model) => model.modelId.trim().length > 0)
    : [];

  const fixedProvider = subAgentProviderId
    ? providers.find((provider) => provider.id === subAgentProviderId)
    : undefined;
  const fixedProviderModels = fixedProvider
    ? fixedProvider.models.filter((model) => model.modelId.trim().length > 0)
    : [];

  // Initialize form with agent data when dialog opens
  useEffect(() => {
    if (agent) {
      /* eslint-disable react-hooks/set-state-in-effect --
         Reset local form state whenever a different agent is selected inside the dialog. */
      setName(agent.name);
      setSystemPrompt(agent.systemPrompt);
      setProviderId(agent.providerId ?? null);
      setModelId(agent.modelId ?? null);

      // Migrate old 'fixed' and 'random' strategies to new 'custom' strategy
      const rawStrategy = agent.subAgentModelStrategy ?? 'inherit';
      const strategy = rawStrategy === 'fixed' || rawStrategy === 'random' ? 'custom' : rawStrategy;
      setSubAgentStrategy(strategy);
      
      // For old 'fixed' strategy, convert to pool with single item
      if (rawStrategy === 'fixed' && agent.subAgentModelPreference) {
        setSubAgentPoolSelections([
          `${agent.subAgentModelPreference.providerId}::${agent.subAgentModelPreference.modelId}`
        ]);
        setSubAgentProviderId(null);
        setSubAgentModelId(null);
      } else {
        setSubAgentProviderId(agent.subAgentModelPreference?.providerId ?? agent.providerId ?? null);
        setSubAgentModelId(agent.subAgentModelPreference?.modelId ?? agent.modelId ?? null);
        setSubAgentPoolSelections(
          agent.subAgentModelPool?.map((item) => `${item.providerId}::${item.modelId}`) ?? []
        );
      }
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [agent]);

  // Ensure selected model matches provider selection
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       Keep the chosen model in sync with the currently selected provider. */
    if (!providerId) {
      if (modelId !== null) {
        setModelId(null);
      }
      return;
    }

    const provider = providers.find((item) => item.id === providerId);
    if (!provider) {
      if (modelId !== null) {
        setModelId(null);
      }
      return;
    }

    const hasModel =
      modelId !== null &&
      provider.models.some((model) => model.modelId.trim().length > 0 && model.modelId === modelId);

    if (hasModel) {
      return;
    }

    const fallbackModelId =
      provider.defaultModelId &&
      provider.models.some((model) => model.modelId === provider.defaultModelId)
        ? provider.defaultModelId
        : provider.models.find((model) => model.modelId.trim().length > 0)?.modelId ?? null;

    if (fallbackModelId !== modelId) {
      setModelId(fallbackModelId ?? null);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [providerId, providers, modelId]);

  // Remove pool entries that are no longer valid
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       Prune pool selections that reference models which were removed. */
    setSubAgentPoolSelections((prev) => {
      if (prev.length === 0) return prev;
      const validKeys = new Set(allModelOptions.map((option) => option.key));
      const filtered = prev.filter((value) => validKeys.has(value));
      if (filtered.length === prev.length) {
        return prev;
      }
      return filtered;
    });
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [allModelOptions]);

  const toggleRandomSelection = (key: string) => {
    setSubAgentPoolSelections((prev) =>
      prev.includes(key) ? prev.filter((value) => value !== key) : [...prev, key]
    );
  };

  const setModelSelection = (newProviderId: string, newModelId: string) => {
    setProviderId(newProviderId);
    setModelId(newModelId);
  };

  const setSubAgentModelSelection = (newProviderId: string, newModelId: string) => {
    setSubAgentProviderId(newProviderId);
    setSubAgentModelId(newModelId);
  };

  const buildConfig = (): AgentConfig => {
    const finalProviderId = providerId ?? null;
    const finalModelId = finalProviderId ? modelId ?? null : null;

    // For 'custom' strategy, use the pool (works for both 1 model and multiple)
    const subAgentPool: AgentModelSelection[] =
      subAgentStrategy === 'custom'
        ? subAgentPoolSelections
            .map((value) => {
              const [providerValue, modelValue] = value.split('::');
              if (!providerValue || !modelValue) return null;
              return {
                providerId: providerValue,
                modelId: modelValue,
              };
            })
            .filter((item): item is AgentModelSelection => item !== null)
        : [];

    return {
      name,
      systemPrompt,
      providerId: finalProviderId,
      modelId: finalModelId,
      subAgentModelStrategy: subAgentStrategy,
      subAgentModelPreference: null, // No longer used with simplified model
      subAgentModelPool: subAgentPool,
    };
  };

  return {
    name,
    setName,
    systemPrompt,
    setSystemPrompt,
    providerId,
    setProviderId,
    modelId,
    setModelId,
    setModelSelection,
    subAgentStrategy,
    setSubAgentStrategy,
    subAgentProviderId,
    setSubAgentProviderId,
    subAgentModelId,
    setSubAgentModelId,
    setSubAgentModelSelection,
    subAgentPoolSelections,
    toggleRandomSelection,
    providers,
    availableModels,
    fixedProviderModels,
    allModelOptions,
    buildConfig,
  };
}

