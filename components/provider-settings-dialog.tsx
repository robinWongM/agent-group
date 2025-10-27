'use client';

import { useState, useMemo, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useProviderStore } from '@/stores/provider-store';
import { encryptSecret } from '@/lib/secure-storage';
import { generateShortId } from '@/lib/utils';
import type { ProviderModelOption } from '@/lib/types';
import { ProviderList } from './provider-settings/provider-list';
import { ProviderDetails } from './provider-settings/provider-details';
import { ApiKeyDialog } from './provider-settings/api-key-dialog';
import { ProviderTemplatesDialog } from './provider-settings/provider-templates-dialog';
import { DeleteProviderAlert, ClearKeyAlert } from './provider-settings/confirmation-dialogs';
import { createProviderFromTemplate, type ProviderTemplate } from '@/lib/provider-templates';

interface ProviderSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProviderSettingsDialog({ open, onOpenChange }: ProviderSettingsDialogProps) {
  const {
    providers,
    addProvider,
    updateProvider,
    deleteProvider,
    setProviderModels,
    setProviderApiKey,
    setDefaultModel,
  } = useProviderStore();

  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [apiKeyProviderId, setApiKeyProviderId] = useState<string | null>(null);
  const [apiKeyValue, setApiKeyValue] = useState('');
  const [apiKeySaving, setApiKeySaving] = useState(false);
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);
  
  // Template dialog state
  const [templatesDialogOpen, setTemplatesDialogOpen] = useState(false);

  // Alert dialog state
  const [deleteAlert, setDeleteAlert] = useState<{ providerId: string; providerName: string } | null>(null);
  const [clearKeyAlert, setClearKeyAlert] = useState<string | null>(null);

  const selectedProvider = useMemo(
    () => providers.find((provider) => provider.id === selectedProviderId),
    [providers, selectedProviderId]
  );

  const providerForApiKey = useMemo(
    () => providers.find((provider) => provider.id === apiKeyProviderId),
    [providers, apiKeyProviderId]
  );

  // Auto-select first provider or newly added one
  useEffect(() => {
    if (open && providers.length > 0 && !selectedProviderId) {
      setSelectedProviderId(providers[0].id);
    }
  }, [open, providers, selectedProviderId]);

  // Clear selection if provider is deleted
  useEffect(() => {
    if (selectedProviderId && !providers.find((p) => p.id === selectedProviderId)) {
      setSelectedProviderId(providers.length > 0 ? providers[0].id : null);
    }
  }, [providers, selectedProviderId]);

  const closeApiKeyDialog = () => {
    setApiKeyProviderId(null);
    setApiKeyValue('');
    setApiKeySaving(false);
    setApiKeyError(null);
  };

  useEffect(() => {
    if (!open) {
      closeApiKeyDialog();
      setSelectedProviderId(null);
    }
  }, [open]);

  const handleAddProvider = () => {
    const newProvider = addProvider();
    setSelectedProviderId(newProvider.id);
    toast.success('Provider added');
  };

  const handleAddFromTemplate = (template: ProviderTemplate) => {
    const newProvider = createProviderFromTemplate(template);
    // Manually add the provider using the store's internal structure
    const currentProviders = providers;
    useProviderStore.setState({
      providers: [...currentProviders, newProvider],
    });
    setSelectedProviderId(newProvider.id);
    toast.success(`${template.name} added`, {
      description: `Added with ${template.models.length} pre-configured models`,
    });
  };

  const handleSaveApiKey = async () => {
    if (!providerForApiKey || !apiKeyValue.trim()) {
      setApiKeyError('Enter an API key before saving.');
      return;
    }
    try {
      setApiKeySaving(true);
      setApiKeyError(null);
      const encrypted = await encryptSecret(apiKeyValue.trim());
      setProviderApiKey(providerForApiKey.id, encrypted);
      toast.success('API key saved', {
        description: 'Your API key has been encrypted and stored locally.',
      });
      closeApiKeyDialog();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to encrypt API key';
      setApiKeyError(message);
      toast.error('Failed to save API key', { description: message });
    } finally {
      setApiKeySaving(false);
    }
  };

  const handleClearApiKey = (providerId: string) => {
    setClearKeyAlert(providerId);
  };

  const confirmClearApiKey = () => {
    if (clearKeyAlert) {
      setProviderApiKey(clearKeyAlert, null);
      toast.success('API key removed');
      setClearKeyAlert(null);
    }
  };

  const handleAddModel = (providerId: string) => {
    const provider = providers.find((item) => item.id === providerId);
    if (!provider) return;
    const newModel: ProviderModelOption = {
      id: generateShortId(),
      label: `Model ${provider.models.length + 1}`,
      modelId: '',
    };
    setProviderModels(providerId, [...provider.models, newModel]);
    toast.success('Model added');
  };

  const handleUpdateModel = (providerId: string, modelId: string, updates: Partial<ProviderModelOption>) => {
    const provider = providers.find((item) => item.id === providerId);
    if (!provider) return;
    const updatedModels = provider.models.map((model) =>
      model.id === modelId ? { ...model, ...updates } : model
    );
    setProviderModels(providerId, updatedModels);
  };

  const handleRemoveModel = (providerId: string, modelRecordId: string) => {
    const provider = providers.find((item) => item.id === providerId);
    if (!provider) return;
    const modelToRemove = provider.models.find((model) => model.id === modelRecordId);
    const filtered = provider.models.filter((model) => model.id !== modelRecordId);
    setProviderModels(providerId, filtered);
    if (modelToRemove && provider.defaultModelId === modelToRemove.modelId) {
      setDefaultModel(providerId, null);
    }
    toast.success('Model removed');
  };

  const handleDeleteProvider = (providerId: string, providerName: string) => {
    setDeleteAlert({ providerId, providerName });
  };

  const confirmDeleteProvider = () => {
    if (deleteAlert) {
      deleteProvider(deleteAlert.providerId);
      toast.success('Provider deleted', {
        description: 'Agents using this provider will need to be reconfigured.',
      });
      setDeleteAlert(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl h-[85vh] p-0 flex flex-col gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <DialogTitle>LLM Providers &amp; Models</DialogTitle>
              <DialogDescription className="mt-1.5">
                Configure custom LLM providers, encrypted API keys, and available models.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-1 min-h-0">
          {/* Left Sidebar - Provider List */}
          <div className="w-64 border-r bg-muted/20 flex flex-col">
            <ProviderList
              providers={providers}
              selectedProviderId={selectedProviderId}
              onSelectProvider={setSelectedProviderId}
              onAddProvider={handleAddProvider}
              onAddFromTemplate={() => setTemplatesDialogOpen(true)}
            />
          </div>

          {/* Main Content - Provider Details */}
          <div className="flex-1 flex flex-col min-w-0">
            <ProviderDetails
              provider={selectedProvider || null}
              onUpdate={(updates) => selectedProviderId && updateProvider(selectedProviderId, updates)}
              onDelete={() => selectedProvider && handleDeleteProvider(selectedProvider.id, selectedProvider.name)}
              onSetApiKey={() => {
                if (selectedProviderId) {
                  setApiKeyProviderId(selectedProviderId);
                  setApiKeyValue('');
                  setApiKeyError(null);
                }
              }}
              onClearApiKey={() => selectedProviderId && handleClearApiKey(selectedProviderId)}
              onAddModel={() => selectedProviderId && handleAddModel(selectedProviderId)}
              onUpdateModel={(modelId, updates) => selectedProviderId && handleUpdateModel(selectedProviderId, modelId, updates)}
              onRemoveModel={(modelId) => selectedProviderId && handleRemoveModel(selectedProviderId, modelId)}
              onSetDefaultModel={(modelId) => selectedProviderId && setDefaultModel(selectedProviderId, modelId)}
            />
          </div>
        </div>
      </DialogContent>

      <ProviderTemplatesDialog
        open={templatesDialogOpen}
        onOpenChange={setTemplatesDialogOpen}
        onSelectTemplate={handleAddFromTemplate}
      />

      <ApiKeyDialog
        open={Boolean(apiKeyProviderId)}
        providerName={providerForApiKey?.name || null}
        apiKeyValue={apiKeyValue}
        apiKeyError={apiKeyError}
        isSaving={apiKeySaving}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            closeApiKeyDialog();
          }
        }}
        onValueChange={setApiKeyValue}
        onSave={handleSaveApiKey}
        onCancel={closeApiKeyDialog}
      />

      <DeleteProviderAlert
        open={Boolean(deleteAlert)}
        providerName={deleteAlert?.providerName || 'Untitled Provider'}
        onConfirm={confirmDeleteProvider}
        onCancel={() => setDeleteAlert(null)}
      />

      <ClearKeyAlert
        open={Boolean(clearKeyAlert)}
        onConfirm={confirmClearApiKey}
        onCancel={() => setClearKeyAlert(null)}
      />
    </Dialog>
  );
}
