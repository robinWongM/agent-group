import { StateIndicator } from './common';
import type { DeleteSubAgentToolPart } from '@/lib/types';

export function DeleteSubAgentDisplay(props: DeleteSubAgentToolPart) {
  const output = props.output;
  const state = props.state;

  // Handle error state
  if (state === 'output-error') {
    return (
      <div className="flex items-center gap-2 text-xs">
        <StateIndicator state={state} />
        <span className="text-red-600 dark:text-red-400">
          Failed to delete agent
        </span>
      </div>
    );
  }

  // Handle running state (input-streaming, input-available)
  if (!output || !state || state === 'input-streaming' || state === 'input-available') {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <StateIndicator state={state} />
        <span>Deleting agent...</span>
      </div>
    );
  }

  // Handle completed state
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground italic">
      <StateIndicator state={state} />
      <span>{output?.message || 'Deleted sub-agent'}</span>
    </div>
  );
}

