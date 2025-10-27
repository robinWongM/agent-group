import { ToolUIPart } from 'ai';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';

// Helper component for state indicator
export function StateIndicator({ state }: { state?: ToolUIPart['state'] }) {
  // Running states: input-streaming, input-available
  if (!state || state === 'input-streaming' || state === 'input-available') {
    return (
      <Loader2 className="w-3 h-3 animate-spin flex-shrink-0" />
    );
  }
  
  // Error state: output-error
  if (state === 'output-error') {
    return (
      <XCircle className="w-3 h-3 text-red-500" />
    );
  }
  
  return null;
}

// Helper to get state color classes
export function getStateColorClasses(state?: ToolUIPart['state']) {
  // Error state: output-error
  if (state === 'output-error') {
    return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30';
  }

  return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30';
}

