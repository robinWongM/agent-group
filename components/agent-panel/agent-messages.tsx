'use client';

import { UIMessage } from '@ai-sdk/react';
import { Message, MessageContent } from '@/components/ai-elements/message';
import { Response } from '@/components/ai-elements/response';
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from '@/components/ai-elements/conversation';
import { ToolDisplay } from './tool-display';
import type { ToolMessagePart } from '@/lib/types';

interface AgentMessagesProps {
  messages: UIMessage[];
  agentName: string;
  error: Error | null | undefined;
}

export function AgentMessages({
  messages,
  agentName,
  error,
}: AgentMessagesProps) {
  return (
    <Conversation className="flex-1">
      <ConversationContent className="px-4 py-0">
        {messages.length === 0 ? (
          <ConversationEmptyState
            title="Start a conversation"
            description={`Type a message below to chat with ${agentName}`}
          />
        ) : (
          <>
            {messages.map((message) => (
              <Message from={message.role} key={message.id}>
                <MessageContent variant="flat">
                  {message.parts.map((part, index) => {
                    if (part.type === 'text') {
                      return (
                        <Response key={index}>
                          {part.text}
                        </Response>
                      );
                    }

                    if (part.type === 'reasoning') {
                      return (
                        <Response key={index}>
                          {part.text}
                        </Response>
                      );
                    }

                    // Handle tool parts
                    const partType = part.type as string;
                    if (partType.startsWith('tool-')) {
                      // Get input from current or previous part
                      let toolInput = 'input' in part ? part.input : undefined;

                      // If we don't have input but we have output, look for input in previous parts
                      if (!toolInput && 'output' in part && 'toolCallId' in part) {
                        const currentToolCallId = part.toolCallId;
                        const matchingPart = message.parts.find(
                          (p): p is typeof part => 'toolCallId' in p && p.toolCallId === currentToolCallId && 'input' in p
                        );
                        if (matchingPart && 'input' in matchingPart) {
                          toolInput = matchingPart.input;
                        }
                      }

                      // Construct the tool part object
                      const toolPart = {
                        type: partType,
                        toolCallId: 'toolCallId' in part ? part.toolCallId : '',
                        input: toolInput,
                        output: 'output' in part ? part.output : undefined,
                        state: 'state' in part ? part.state : undefined,
                      };

                      const typedPart = toolPart as ToolMessagePart;
                      return (
                        <div key={index} className="py-1">
                          <ToolDisplay {...typedPart} />
                        </div>
                      );
                    }

                    return null;
                  })}
                </MessageContent>
              </Message>
            ))}
            {error && (
              <div className="flex justify-center p-4">
                <div className="bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100 rounded-lg px-4 py-2">
                  <div className="text-sm">Error: {error.message}</div>
                </div>
              </div>
            )}
          </>
        )}
      </ConversationContent>
      <ConversationScrollButton />
    </Conversation>
  );
}
