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
}

export function AgentInput({
  input,
  onInputChange,
  onSubmit,
  status,
  isLoading,
}: AgentInputProps) {
  return (
    <CardFooter className="p-0">
      <div className="w-full p-4 border-t border-zinc-200 dark:border-zinc-800">
        <PromptInput onSubmit={onSubmit}>
          <PromptInputBody>
            <PromptInputTextarea
              onChange={(e) => onInputChange(e.target.value)}
              value={input}
              placeholder="Type your message..."
            />
          </PromptInputBody>
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit
              disabled={!input.trim() && !isLoading}
              status={status}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </CardFooter>
  );
}

