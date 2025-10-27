'use client';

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
import { Label } from '@/components/ui/label';

interface ApiKeyDialogProps {
  open: boolean;
  providerName: string | null;
  apiKeyValue: string;
  apiKeyError: string | null;
  isSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onValueChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function ApiKeyDialog({
  open,
  providerName,
  apiKeyValue,
  apiKeyError,
  isSaving,
  onOpenChange,
  onValueChange,
  onSave,
  onCancel,
}: ApiKeyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {providerName ? `Set API Key for ${providerName}` : 'Set API Key'}
          </DialogTitle>
          <DialogDescription>
            The key is never sent to a server and is encrypted with AES-GCM using the Web Crypto API.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Label htmlFor="api-key-input">API Key</Label>
          <Input
            id="api-key-input"
            type="password"
            value={apiKeyValue}
            onChange={(event) => onValueChange(event.target.value)}
            placeholder="Paste your provider API key"
            autoFocus
          />
          {apiKeyError && <p className="text-xs text-red-500">{apiKeyError}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save Key'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

