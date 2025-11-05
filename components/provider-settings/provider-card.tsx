'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Trash2 } from 'lucide-react';
import type { LlmProviderConfig, ProviderModelOption } from '@/lib/types';
import { ProviderForm } from './provider-form';
import { ApiKeySection } from './api-key-section';
import { ModelsSection } from './models-section';

interface ProviderCardProps {
  provider: LlmProviderConfig;
  onUpdate: (updates: Partial<LlmProviderConfig>) => void;
  onDelete: () => void;
  onSetApiKey: () => void;
  onClearApiKey: () => void;
  onAddModel: () => void;
  onUpdateModel: (modelId: string, updates: Partial<ProviderModelOption>) => void;
  onRemoveModel: (modelId: string) => void;
  onSetDefaultModel: (modelId: string) => void;
}

export function ProviderCard({
  provider,
  onUpdate,
  onDelete,
  onSetApiKey,
  onClearApiKey,
  onAddModel,
  onUpdateModel,
  onRemoveModel,
  onSetDefaultModel,
}: ProviderCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <CardTitle className="text-base">
              {provider.name || 'Untitled Provider'}
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              {provider.baseUrl || 'Base URL not set'}
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            title="Delete provider"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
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
      </CardContent>
    </Card>
  );
}

