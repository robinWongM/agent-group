'use client';

import { CardFooter } from '@/components/ui/card';
import {
  PromptInput,
  PromptInputBody,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
  type PromptInputMessage,
} from '@/components/ai-elements/prompt-input';
import { ChatStatus } from 'ai';

interface AgentInputProps {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: (message: PromptInputMessage) => void;
  status: ChatStatus;
  isLoading: boolean;
  disabledReason?: string | null;
}

export function AgentInput({
  input,
  onInputChange,
  onSubmit,
  status,
  isLoading,
  disabledReason,
}: AgentInputProps) {
  const isDisabled = Boolean(disabledReason);
  const placeholder = isDisabled ? disabledReason ?? undefined : 'Type your message...';

  return (
    <CardFooter className="p-0">
      <div className="w-full p-4 border-t border-zinc-200 dark:border-zinc-800">
        <PromptInput
          onSubmit={(message) => {
            if (isDisabled) {
              return;
            }
            onSubmit(message);
          }}
        >
          <PromptInputBody>
            <PromptInputTextarea
              onChange={(e) => onInputChange(e.target.value)}
              value={input}
              placeholder={placeholder}
              disabled={isDisabled}
            />
          </PromptInputBody>
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit
              disabled={isDisabled || (!input.trim() && !isLoading)}
              status={status}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </CardFooter>
  );
}
