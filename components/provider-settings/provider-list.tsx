'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Check, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LlmProviderConfig } from '@/lib/types';

interface ProviderListProps {
  providers: LlmProviderConfig[];
  selectedProviderId: string | null;
  onSelectProvider: (providerId: string) => void;
  onAddProvider: () => void;
  onAddFromTemplate: () => void;
}

export function ProviderList({
  providers,
  selectedProviderId,
  onSelectProvider,
  onAddProvider,
  onAddFromTemplate,
}: ProviderListProps) {
  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="p-3 border-b shrink-0 space-y-2">
        <Button onClick={onAddFromTemplate} className="w-full" size="sm" variant="default">
          <Sparkles className="h-4 w-4 mr-2" />
          From Template
        </Button>
        <Button onClick={onAddProvider} className="w-full" size="sm" variant="outline">
          <Plus className="h-4 w-4 mr-2" />
          Custom Provider
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-0.5">
          {providers.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">
              No providers yet
            </div>
          ) : (
            providers.map((provider) => (
              <button
                key={provider.id}
                onClick={() => onSelectProvider(provider.id)}
                className={cn(
                  'w-full text-left px-3 py-2 rounded-md transition-all',
                  'hover:bg-accent/50 hover:text-accent-foreground',
                  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                  selectedProviderId === provider.id && 'bg-accent text-accent-foreground'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">
                      {provider.name || 'Untitled Provider'}
                    </div>
                    <div className="text-xs text-muted-foreground truncate mt-0.5">
                      {provider.models.length} {provider.models.length === 1 ? 'model' : 'models'}
                    </div>
                  </div>
                  {provider.encryptedApiKey && (
                    <Check className="h-3.5 w-3.5 text-green-600 dark:text-green-500 shrink-0" />
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

