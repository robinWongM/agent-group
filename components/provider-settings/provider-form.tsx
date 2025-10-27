'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { LlmProviderConfig, SdkPackage } from '@/lib/types';
import { SDK_PACKAGE_OPTIONS } from '@/lib/provider-templates';

interface ProviderFormProps {
  provider: LlmProviderConfig;
  onUpdate: (updates: Partial<LlmProviderConfig>) => void;
}

export function ProviderForm({ provider, onUpdate }: ProviderFormProps) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`provider-name-${provider.id}`}>Display Name</Label>
          <Input
            id={`provider-name-${provider.id}`}
            value={provider.name}
            onChange={(event) => onUpdate({ name: event.target.value })}
            placeholder="My Provider"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`provider-sdk-${provider.id}`}>AI SDK Package</Label>
          <Select
            value={provider.sdkPackage}
            onValueChange={(value: SdkPackage) => onUpdate({ sdkPackage: value })}
          >
            <SelectTrigger id={`provider-sdk-${provider.id}`}>
              <SelectValue placeholder="Select SDK package" />
            </SelectTrigger>
            <SelectContent>
              {SDK_PACKAGE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`provider-base-url-${provider.id}`}>Base URL</Label>
        <Input
          id={`provider-base-url-${provider.id}`}
          value={provider.baseUrl}
          onChange={(event) => onUpdate({ baseUrl: event.target.value })}
          placeholder="https://api.example.com/v1"
        />
      </div>
    </div>
  );
}

