import { CollapsibleItem } from '../collapsible-item';
import { StateIndicator } from './common';
import type { CreateSubAgentToolPart } from '@/lib/types';

export function CreateSubAgentDisplay(props: CreateSubAgentToolPart) {
  const input = props.input;
  const output = props.output;
  const state = props.state;
  const agentName = input?.name || '';
  const systemPrompt = input?.systemPrompt || '';

  // Handle error state
  if (state === 'output-error') {
    return (
      <div className="flex items-center gap-2 text-xs">
        <StateIndicator state={state} />
        <span className="text-red-600 dark:text-red-400">
          Failed to create agent "{agentName}"
        </span>
      </div>
    );
  }

  const isCreated = state === 'output-available';

  // Handle completed state
  return (
    <CollapsibleItem
      summary={(isExpanded) => (
        <span className="text-xs text-muted-foreground flex items-center gap-1.5 min-w-0">
          <StateIndicator state={state} />
          <span className="shrink-0">
            {isCreated ? 'Created' : 'Creating'}</span>
          <span className="text-foreground font-medium shrink-0">{agentName}</span>
          {!isExpanded && systemPrompt && (
            <span className="opacity-40 truncate">{systemPrompt}</span>
          )}
        </span>
      )}
    >
      {systemPrompt && (
        <div className="mt-1 text-xs text-muted-foreground">
          {systemPrompt}
        </div>
      )}
    </CollapsibleItem>
  );
}

