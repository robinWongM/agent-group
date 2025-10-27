'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, CheckCircle2 } from 'lucide-react';
import { PROVIDER_TEMPLATES, SDK_PACKAGE_OPTIONS, type ProviderTemplate } from '@/lib/provider-templates';

interface ProviderTemplatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTemplate: (template: ProviderTemplate) => void;
}

export function ProviderTemplatesDialog({
  open,
  onOpenChange,
  onSelectTemplate,
}: ProviderTemplatesDialogProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTemplates = PROVIDER_TEMPLATES.filter(
    (template) =>
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.models.some((model) => model.label.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleSelectTemplate = (template: ProviderTemplate) => {
    onSelectTemplate(template);
    onOpenChange(false);
    setSearchQuery('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl h-[80vh] p-0 flex flex-col gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle>Add from Templates</DialogTitle>
          <DialogDescription>
            Choose from popular AI providers with pre-configured models
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col h-full overflow-hidden">
          <div className="px-6 py-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search providers or models..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="px-6 pb-6 space-y-3">
              {filteredTemplates.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  No providers found matching &quot;{searchQuery}&quot;
                </div>
              ) : (
                filteredTemplates.map((template) => (
                  <div
                    key={template.name}
                    className="border rounded-lg p-4 hover:bg-accent/50 transition-colors"
                  >
                     <div className="flex items-start justify-between gap-4 mb-3">
                       <div className="flex-1">
                         <div className="flex items-center gap-2">
                           <h3 className="font-semibold text-base">{template.name}</h3>
                           <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                             {SDK_PACKAGE_OPTIONS.find(opt => opt.value === template.sdkPackage)?.label}
                           </Badge>
                         </div>
                         <p className="text-sm text-muted-foreground mt-0.5">
                           {template.description}
                         </p>
                         {template.baseUrl && (
                           <p className="text-xs text-muted-foreground/80 mt-1 font-mono">
                             {template.baseUrl}
                           </p>
                         )}
                       </div>
                      <Button
                        size="sm"
                        onClick={() => handleSelectTemplate(template)}
                        className="shrink-0"
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add
                      </Button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {template.models.slice(0, 6).map((model) => (
                        <Badge key={model.modelId} variant="secondary" className="text-xs">
                          {model.label}
                        </Badge>
                      ))}
                      {template.models.length > 6 && (
                        <Badge variant="outline" className="text-xs">
                          +{template.models.length - 6} more
                        </Badge>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-muted/30 shrink-0">
          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Templates provide common configurations. You can customize the provider name, base URL, and models after adding.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

