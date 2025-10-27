'use client';

import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Trash2 } from 'lucide-react';
import type { LlmProviderConfig, ProviderModelOption } from '@/lib/types';
import { SDK_PACKAGE_OPTIONS } from '@/lib/provider-templates';
import { ProviderForm } from './provider-form';
import { ApiKeySection } from './api-key-section';
import { ModelsSection } from './models-section';

interface ProviderDetailsProps {
  provider: LlmProviderConfig | null;
  onUpdate: (updates: Partial<LlmProviderConfig>) => void;
  onDelete: () => void;
  onSetApiKey: () => void;
  onClearApiKey: () => void;
  onAddModel: () => void;
  onUpdateModel: (modelId: string, updates: Partial<ProviderModelOption>) => void;
  onRemoveModel: (modelId: string) => void;
  onSetDefaultModel: (modelId: string) => void;
}

export function ProviderDetails({
  provider,
  onUpdate,
  onDelete,
  onSetApiKey,
  onClearApiKey,
  onAddModel,
  onUpdateModel,
  onRemoveModel,
  onSetDefaultModel,
}: ProviderDetailsProps) {
  if (!provider) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-muted-foreground">
          <p className="text-sm">Select a provider to view details</p>
          <p className="text-xs mt-1">or add a new one to get started</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b shrink-0 bg-muted/10">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold truncate">
                {provider.name || 'Untitled Provider'}
              </h3>
              <Badge variant="secondary" className="text-xs shrink-0">
                {SDK_PACKAGE_OPTIONS.find(opt => opt.value === provider.sdkPackage)?.label}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1 truncate">
              {provider.baseUrl || 'Base URL not set'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            title="Delete provider"
            className="shrink-0"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="px-6 py-5 space-y-6">
          <ProviderForm provider={provider} onUpdate={onUpdate} />

          <Separator />

          <ApiKeySection
            hasApiKey={Boolean(provider.encryptedApiKey)}
            onSetApiKey={onSetApiKey}
            onClearApiKey={onClearApiKey}
          />

          <Separator />

          <ModelsSection
            provider={provider}
            onAddModel={onAddModel}
            onUpdateModel={onUpdateModel}
            onRemoveModel={onRemoveModel}
            onSetDefaultModel={onSetDefaultModel}
          />
        </div>
      </div>
    </div>
  );
}

