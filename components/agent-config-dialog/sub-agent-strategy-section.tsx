import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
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
import { SubAgentModelStrategy } from '@/lib/types';
import { X } from 'lucide-react';

interface SubAgentStrategySectionProps {
  strategy: SubAgentModelStrategy;
  onStrategyChange: (strategy: SubAgentModelStrategy) => void;
  allModelOptions: Array<{
    key: string;
    providerId: string;
    modelId: string;
    label: string;
    providerLabel: string;
  }>;
  subAgentPoolSelections: string[];
  onToggleRandomSelection: (key: string) => void;
}

export function SubAgentStrategySection({
  strategy,
  onStrategyChange,
  allModelOptions,
  subAgentPoolSelections,
  onToggleRandomSelection,
}: SubAgentStrategySectionProps) {
  const [poolPopoverOpen, setPoolPopoverOpen] = useState(false);

  const selectedPoolModels = allModelOptions.filter((option) =>
    subAgentPoolSelections.includes(option.key)
  );

  return (
    <div className="grid gap-3">
      <div>
        <Label>Sub-agent model strategy</Label>
        <p className="text-xs text-muted-foreground">
          Determines which model is used when this agent creates new sub-agents with the tool.
        </p>
      </div>

      <RadioGroup value={strategy} onValueChange={onStrategyChange}>
        <div className="space-y-3">
          <div className="flex items-start space-x-3 space-y-0">
            <RadioGroupItem value="inherit" id="inherit" />
            <div className="grid gap-1.5 leading-none">
              <label
                htmlFor="inherit"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                Use this agent&apos;s provider and model
              </label>
              <p className="text-xs text-muted-foreground">
                Sub-agents will inherit the same model configuration
              </p>
            </div>
          </div>

          <div className="flex items-start space-x-3 space-y-0">
            <RadioGroupItem value="custom" id="custom" />
            <div className="grid gap-1.5 leading-none">
              <label
                htmlFor="custom"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                Use specific model(s)
              </label>
              <p className="text-xs text-muted-foreground">
                Select one model for fixed behavior, or multiple for random selection
              </p>
            </div>
          </div>
        </div>
      </RadioGroup>

      {strategy === 'custom' && (
        <div className="grid gap-3 rounded-md border p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Label>Model Selection</Label>
              {selectedPoolModels.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  ({selectedPoolModels.length} model{selectedPoolModels.length !== 1 ? 's' : ''})
                  {selectedPoolModels.length === 1 ? ' - Fixed' : ' - Random'}
                </span>
              )}
            </div>
            <Popover open={poolPopoverOpen} onOpenChange={setPoolPopoverOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  {selectedPoolModels.length === 0 ? 'Select Models' : 'Add/Remove'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[300px] p-0" align="end">
                <Command>
                  <CommandInput placeholder="Search models..." />
                  <CommandList>
                    <CommandEmpty>No models found.</CommandEmpty>
                    <CommandGroup>
                      {allModelOptions.map((option) => {
                        const isSelected = subAgentPoolSelections.includes(option.key);
                        return (
                          <CommandItem
                            key={option.key}
                            value={`${option.label} ${option.providerLabel}`}
                            onSelect={() => onToggleRandomSelection(option.key)}
                          >
                            <div className="flex items-center gap-2 flex-1">
                              <Checkbox
                                checked={isSelected}
                                className="pointer-events-none"
                              />
                              <div className="flex flex-col flex-1 min-w-0">
                                <span className="font-medium truncate text-sm">
                                  {option.label}
                                </span>
                                <span className="text-xs text-muted-foreground truncate">
                                  {option.providerLabel}
                                </span>
                              </div>
                            </div>
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {selectedPoolModels.length === 0 ? (
            <div className="rounded border border-dashed p-6 text-center">
              <p className="text-sm text-muted-foreground">
                No models selected. Click &quot;Select Models&quot; to choose one or more models.
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Select 1 model for fixed behavior, or multiple for random selection.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {selectedPoolModels.map((option) => (
                <div
                  key={option.key}
                  className="flex items-center gap-2 rounded-md border bg-secondary px-3 py-1.5 text-sm"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">{option.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {option.providerLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleRandomSelection(option.key)}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

