'use client';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Plus } from 'lucide-react';
import type { LlmProviderConfig, ProviderModelOption } from '@/lib/types';
import { ModelCard } from './model-card';

interface ModelsSectionProps {
  provider: LlmProviderConfig;
  onAddModel: () => void;
  onUpdateModel: (modelId: string, updates: Partial<ProviderModelOption>) => void;
  onRemoveModel: (modelId: string) => void;
  onSetDefaultModel: (modelId: string) => void;
}

export function ModelsSection({
  provider,
  onAddModel,
  onUpdateModel,
  onRemoveModel,
  onSetDefaultModel,
}: ModelsSectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Models</Label>
        <Button variant="outline" size="sm" onClick={onAddModel}>
          <Plus className="h-4 w-4 mr-2" />
          Add Model
        </Button>
      </div>

      {provider.models.length === 0 ? (
        <Card className="border-dashed">
          <CardContent>
            <p className="text-center text-xs text-muted-foreground">
              No models defined for this provider.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {provider.models.map((model) => (
              <ModelCard
                key={model.id}
                model={model}
                isDefault={provider.defaultModelId === model.modelId}
                onUpdate={(updates: Partial<ProviderModelOption>) => onUpdateModel(model.id, updates)}
                onRemove={() => onRemoveModel(model.id)}
                onSetDefault={() => onSetDefaultModel(model.modelId)}
              />
          ))}
        </div>
      )}
    </div>
  );
}

