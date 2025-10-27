'use client';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { KeyRound, X, Check } from 'lucide-react';

interface ApiKeySectionProps {
  hasApiKey: boolean;
  onSetApiKey: () => void;
  onClearApiKey: () => void;
}

export function ApiKeySection({ hasApiKey, onSetApiKey, onClearApiKey }: ApiKeySectionProps) {
  return (
    <div className="space-y-3">
      <Label className="text-sm font-medium">API Key</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onSetApiKey}>
          <KeyRound className="h-4 w-4 mr-2" />
          {hasApiKey ? 'Update' : 'Set API Key'}
        </Button>
        {hasApiKey ? (
          <>
            <Badge className="gap-1 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
              <Check className="h-3 w-3" />
              Encrypted
            </Badge>
            <Button variant="ghost" size="sm" onClick={onClearApiKey}>
              <X className="h-4 w-4 mr-1" />
              Remove
            </Button>
          </>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">Not configured</Badge>
        )}
      </div>
    </div>
  );
}

