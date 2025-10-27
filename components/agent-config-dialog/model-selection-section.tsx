import { useMemo, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { LlmProviderConfig, ProviderModelOption } from '@/lib/types';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModelSelectionSectionProps {
  providers: LlmProviderConfig[];
  providerId: string | null;
  modelId: string | null;
  onModelSelectionChange: (providerId: string, modelId: string) => void;
}

interface ModelOption {
  key: string;
  providerId: string;
  modelId: string;
  providerName: string;
  modelLabel: string;
  displayText: string;
}

export function ModelSelectionSection({
  providers,
  providerId,
  modelId,
  onModelSelectionChange,
}: ModelSelectionSectionProps) {
  const [open, setOpen] = useState(false);

  // Create flat list of all provider/model combinations
  const allOptions = useMemo<ModelOption[]>(() => {
    return providers.flatMap((provider) =>
      provider.models
        .filter((model: ProviderModelOption) => model.modelId.trim().length > 0)
        .map((model: ProviderModelOption) => ({
          key: `${provider.id}::${model.modelId}`,
          providerId: provider.id,
          modelId: model.modelId,
          providerName: provider.name || 'Untitled Provider',
          modelLabel: model.label || model.modelId,
          displayText: `${provider.name || 'Untitled Provider'} / ${model.label || model.modelId}`,
        }))
    );
  }, [providers]);

  // Get current selection
  const selectedOption = allOptions.find(
    (opt) => opt.providerId === providerId && opt.modelId === modelId
  );

  const handleSelect = (optionKey: string) => {
    const option = allOptions.find((opt) => opt.key === optionKey);
    if (option) {
      onModelSelectionChange(option.providerId, option.modelId);
      setOpen(false);
    }
  };

  if (allOptions.length === 0) {
    return (
      <div className="grid gap-2">
        <Label>Model</Label>
        <div className="rounded border border-dashed p-3 text-sm text-muted-foreground">
          Configure providers and models in the main toolbar first.
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <Label>Model</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between"
          >
            <span className="truncate">
              {selectedOption ? selectedOption.displayText : 'Select model...'}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command defaultValue={selectedOption?.key}>
            <CommandInput placeholder="Search models..." />
            <CommandList>
              <CommandEmpty>No models found.</CommandEmpty>
              <CommandGroup>
                {allOptions.map((option) => (
                  <CommandItem
                    key={option.key}
                    value={option.displayText}
                    onSelect={() => handleSelect(option.key)}
                  >
                    <div className="flex flex-col items-start flex-1 min-w-0">
                      <span className="font-medium truncate w-full">
                        {option.modelLabel}
                      </span>
                      <span className="text-xs text-muted-foreground truncate w-full">
                        {option.providerName}
                      </span>
                    </div>
                    <Check
                      className={cn(
                        "ml-auto h-4 w-4",
                        selectedOption?.key === option.key ? "opacity-100" : "opacity-0"
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
