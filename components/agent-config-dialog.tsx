'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Agent,
  AgentConfig,
  AgentModelSelection,
  SubAgentModelStrategy,
} from '@/lib/types';
import { useProviderStore } from '@/stores/provider-store';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface AgentConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agent: Agent | null;
  onSave: (agentId: string, config: AgentConfig) => void;
}

export function AgentConfigDialog({ open, onOpenChange, agent, onSave }: AgentConfigDialogProps) {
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

      const strategy = agent.subAgentModelStrategy ?? 'inherit';
      setSubAgentStrategy(strategy);
      setSubAgentProviderId(agent.subAgentModelPreference?.providerId ?? agent.providerId ?? null);
      setSubAgentModelId(agent.subAgentModelPreference?.modelId ?? agent.modelId ?? null);
      setSubAgentPoolSelections(
        agent.subAgentModelPool?.map((item) => `${item.providerId}::${item.modelId}`) ?? []
      );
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

  // Ensure fixed strategy selections remain valid
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       Keep the fixed sub-agent provider/model selections aligned with available options. */
    if (subAgentStrategy !== 'fixed') {
      return;
    }

    const providerCandidates = providers.filter((provider) =>
      provider.models.some((model) => model.modelId.trim().length > 0)
    );

    if (providerCandidates.length === 0) {
      if (subAgentProviderId !== null) {
        setSubAgentProviderId(null);
      }
      if (subAgentModelId !== null) {
        setSubAgentModelId(null);
      }
      return;
    }

    let effectiveProviderId = subAgentProviderId;
    if (!effectiveProviderId || !providerCandidates.some((p) => p.id === effectiveProviderId)) {
      effectiveProviderId = providerId ?? providerCandidates[0]?.id ?? null;
      if (effectiveProviderId !== subAgentProviderId) {
        setSubAgentProviderId(effectiveProviderId);
      }
    }

    if (!effectiveProviderId) {
      if (subAgentModelId !== null) {
        setSubAgentModelId(null);
      }
      return;
    }

    const provider = providers.find((p) => p.id === effectiveProviderId);
    if (!provider) {
      if (subAgentModelId !== null) {
        setSubAgentModelId(null);
      }
      return;
    }

    const validModel =
      subAgentModelId !== null &&
      provider.models.some((model) => model.modelId.trim().length > 0 && model.modelId === subAgentModelId);

    if (validModel) {
      return;
    }

    const fallbackModelId =
      provider.defaultModelId &&
      provider.models.some((model) => model.modelId === provider.defaultModelId)
        ? provider.defaultModelId
        : provider.models.find((model) => model.modelId.trim().length > 0)?.modelId ?? null;

    if (fallbackModelId !== subAgentModelId) {
      setSubAgentModelId(fallbackModelId ?? null);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [
    subAgentStrategy,
    subAgentProviderId,
    subAgentModelId,
    providerId,
    providers,
  ]);

  // Remove random pool entries that are no longer valid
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

  const handleSave = () => {
    if (!agent) return;

    const finalProviderId = providerId ?? null;
    const finalModelId = finalProviderId ? modelId ?? null : null;

    const subAgentPreference: AgentModelSelection | null =
      subAgentStrategy === 'fixed' && subAgentProviderId && subAgentModelId
        ? { providerId: subAgentProviderId, modelId: subAgentModelId }
        : null;

    const subAgentPool: AgentModelSelection[] =
      subAgentStrategy === 'random'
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

    onSave(agent.id, {
      name,
      systemPrompt,
      providerId: finalProviderId,
      modelId: finalModelId,
      subAgentModelStrategy: subAgentStrategy,
      subAgentModelPreference: subAgentPreference,
      subAgentModelPool: subAgentPool,
    });
    onOpenChange(false);
  };

  if (!agent) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Configure Agent</DialogTitle>
          <DialogDescription>
            Customize the agent&apos;s behavior and connection settings.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-5 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Agent Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Agent"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="systemPrompt">System Prompt</Label>
            <Textarea
              id="systemPrompt"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="You are a helpful assistant."
              rows={4}
            />
          </div>

          <div className="grid gap-2">
            <Label>LLM Provider</Label>
            {providers.length === 0 ? (
              <div className="rounded border border-dashed p-3 text-sm text-muted-foreground">
                Configure providers in the main toolbar before selecting one here.
              </div>
            ) : (
              <Select
                value={providerId ?? undefined}
                onValueChange={(value) => setProviderId(value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent>
                  {providers.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id}>
                      {provider.name || 'Untitled Provider'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="grid gap-2">
            <Label>Model</Label>
            {!providerId ? (
              <div className="rounded border border-dashed p-3 text-sm text-muted-foreground">
                Select a provider first.
              </div>
            ) : availableModels.length === 0 ? (
              <div className="rounded border border-dashed p-3 text-sm text-muted-foreground">
                The selected provider has no configured models yet.
              </div>
            ) : (
              <Select
                value={modelId ?? undefined}
                onValueChange={(value) => setModelId(value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  {availableModels.map((model) => (
                    <SelectItem key={model.id} value={model.modelId}>
                      {model.label || model.modelId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="grid gap-3">
            <div>
              <Label>Sub-agent model strategy</Label>
              <p className="text-xs text-muted-foreground">
                Determines which model is used when this agent creates new sub-agents with the tool.
              </p>
            </div>
            <div className="space-y-2 rounded-md border p-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  className="h-4 w-4"
                  checked={subAgentStrategy === 'inherit'}
                  name="subAgentStrategy"
                  onChange={() => setSubAgentStrategy('inherit')}
                />
                <span>Use this agent&apos;s provider and model</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  className="h-4 w-4"
                  checked={subAgentStrategy === 'fixed'}
                  name="subAgentStrategy"
                  onChange={() => setSubAgentStrategy('fixed')}
                />
                <span>Always use a specific model</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  className="h-4 w-4"
                  checked={subAgentStrategy === 'random'}
                  name="subAgentStrategy"
                  onChange={() => setSubAgentStrategy('random')}
                />
                <span>Select randomly from a pool of models</span>
              </label>
            </div>

            {subAgentStrategy === 'fixed' && (
              <div className="grid gap-3 rounded-md border p-3">
                <div className="grid gap-2">
                  <Label>Sub-agent provider</Label>
                  {providers.length === 0 ? (
                    <div className="rounded border border-dashed p-3 text-sm text-muted-foreground">
                      No providers available.
                    </div>
                  ) : (
                    <Select
                      value={subAgentProviderId ?? undefined}
                      onValueChange={(value) => setSubAgentProviderId(value)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select provider" />
                      </SelectTrigger>
                      <SelectContent>
                        {providers.map((provider) => (
                          <SelectItem key={provider.id} value={provider.id}>
                            {provider.name || 'Untitled Provider'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className="grid gap-2">
                  <Label>Sub-agent model</Label>
                  {!subAgentProviderId ? (
                    <div className="rounded border border-dashed p-3 text-sm text-muted-foreground">
                      Select a provider to choose a model.
                    </div>
                  ) : fixedProviderModels.length === 0 ? (
                    <div className="rounded border border-dashed p-3 text-sm text-muted-foreground">
                      The selected provider has no models configured.
                    </div>
                  ) : (
                    <Select
                      value={subAgentModelId ?? undefined}
                      onValueChange={(value) => setSubAgentModelId(value)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select model" />
                      </SelectTrigger>
                      <SelectContent>
                        {fixedProviderModels.map((model) => (
                          <SelectItem key={model.id} value={model.modelId}>
                            {model.label || model.modelId}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            )}

            {subAgentStrategy === 'random' && (
              <div className="grid gap-2 rounded-md border p-3">
                <div className="text-sm">
                  Select one or more models. Each time a sub-agent is created, one will be chosen at random.
                </div>
                {allModelOptions.length === 0 ? (
                  <div className="rounded border border-dashed p-3 text-sm text-muted-foreground">
                    No models available. Configure providers and models first.
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {allModelOptions.map((option) => (
                      <label
                        key={option.key}
                        className="flex items-start gap-3 text-sm rounded-md border p-2"
                      >
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4"
                          checked={subAgentPoolSelections.includes(option.key)}
                          onChange={() => toggleRandomSelection(option.key)}
                        />
                        <div className="flex flex-col">
                          <span className="font-medium">{option.label}</span>
                          <span className="text-xs text-muted-foreground">{option.providerLabel}</span>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save Changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
