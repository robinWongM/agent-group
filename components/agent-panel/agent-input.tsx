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
import { AgentMultiSelect } from '@/components/ui/agent-multi-select';

interface Agent {
  id: string;
  name: string;
}

interface AgentInputProps {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: (message: PromptInputMessage) => void;
  status: ChatStatus;
  isLoading: boolean;
  disabledReason?: string | null;
  // 新增：用于用户Agent选择目标
  availableAgents?: Agent[];
  selectedTargetIds?: string[];
  onTargetChange?: (targetIds: string[]) => void;
}

export function AgentInput({
  input,
  onInputChange,
  onSubmit,
  status,
  isLoading,
  disabledReason,
  availableAgents,
  selectedTargetIds,
  onTargetChange,
}: AgentInputProps) {
  const isDisabled = Boolean(disabledReason);
  const placeholder = isDisabled ? disabledReason ?? undefined : 'Type your message...';
  const showTargetSelector = availableAgents && availableAgents.length > 0;

  return (
    <CardFooter className="p-0">
      <div className="w-full p-4 border-t border-zinc-200 dark:border-zinc-800">
        {showTargetSelector && (
          <AgentMultiSelect
            agents={availableAgents}
            selectedIds={selectedTargetIds || []}
            onChange={onTargetChange || (() => {})}
            placeholder="Select target agents"
            className="mb-2"
          />
        )}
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
