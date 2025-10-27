'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { X } from 'lucide-react';
import type { ProviderModelOption } from '@/lib/types';

interface ModelCardProps {
  model: ProviderModelOption;
  isDefault: boolean;
  onUpdate: (updates: Partial<ProviderModelOption>) => void;
  onRemove: () => void;
  onSetDefault: () => void;
}

export function ModelCard({ model, isDefault, onUpdate, onRemove, onSetDefault }: ModelCardProps) {
  return (
    <Card className="border shadow-sm">
      <CardContent className="p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] items-end">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`model-label-${model.id}`} className="text-xs font-medium">
              Label
            </Label>
            <Input
              id={`model-label-${model.id}`}
              value={model.label}
              onChange={(event) => onUpdate({ label: event.target.value })}
              placeholder="Readable name"
              className="h-9"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`model-id-${model.id}`} className="text-xs font-medium">
              Model ID
            </Label>
            <Input
              id={`model-id-${model.id}`}
              value={model.modelId}
              onChange={(event) => onUpdate({ modelId: event.target.value })}
              placeholder="e.g. gpt-4o-mini"
              className="h-9"
            />
          </div>
          <div className="flex items-center gap-1.5 justify-end">
            <Button
              variant={isDefault ? 'default' : 'outline'}
              size="sm"
              onClick={onSetDefault}
              className="h-9"
            >
              {isDefault ? 'Default' : 'Set default'}
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onRemove} 
              title="Remove model"
              className="h-9 w-9"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

