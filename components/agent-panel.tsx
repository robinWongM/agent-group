'use client';

import { useState, useEffect, useCallback } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { Agent } from '@/lib/types';
import { useAgentStore } from '@/stores/agent-store';
import { messageBus } from '@/lib/message-bus';
import { Card } from '@/components/ui/card';
import { type PromptInputMessage } from '@/components/ai-elements/prompt-input';
import { AgentHeader } from './agent-panel/agent-header';
import { AgentMessages } from './agent-panel/agent-messages';
import { AgentInput } from './agent-panel/agent-input';
import {
  handleListAgents,
  handleSendMessageToAgent,
  handleSendMessageToAllAgents,
  handlePollMessages,
  handleCreateSubAgent,
  handleDeleteSubAgent,
} from './agent-panel/tool-handlers';

interface AgentPanelProps {
  agent: Agent;
  onDelete: (agentId: string) => void;
  onConfigClick: (agentId: string) => void;
  onClearContext: (agentId: string) => void;
}

export function AgentPanel({
  agent,
  onDelete,
  onConfigClick,
  onClearContext,
}: AgentPanelProps) {
  const [input, setInput] = useState('');

  // Get functions from Zustand store
  const updateAgentMessages = useAgentStore((state) => state.updateAgentMessages);

  // Convert persisted messages to UIMessage format
  const initialMessages = agent.messages;

  const { messages, sendMessage, status, error, addToolResult, stop, setMessages } = useChat({
    id: agent.id,
    messages: initialMessages, // Initialize with persisted messages
    transport: new DefaultChatTransport({
      api: '/api/chat',
      body: {
        config: {
          systemPrompt: agent.systemPrompt,
          isMainAgent: agent.isMainAgent,
          agentId: agent.id,
          agentName: agent.name,
        },
      },
    }),

    // Automatically submit when all tool results are available
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,

    async onFinish({ messages }) {
      updateAgentMessages(agent.id, messages);
    },

    // Client-side tool execution
    async onToolCall({ toolCall }) {
      // Skip dynamic tools
      if (toolCall.dynamic) {
        return;
      }

      try {
        switch (toolCall.toolName) {
          case 'list_agents':
            handleListAgents(toolCall.toolCallId, addToolResult, agent.name);
            break;

          case 'send_message_to_all_agents': {
            const { message } = toolCall.input as { message: string };
            handleSendMessageToAllAgents(toolCall.toolCallId, message, addToolResult, agent.id, agent.name);
            break;
          }

          case 'send_message_to_agent': {
            const { agentNames, message } = toolCall.input as { agentNames: string[]; message: string };
            handleSendMessageToAgent(toolCall.toolCallId, agentNames, message, addToolResult, agent.id, agent.name);
            break;
          }

          case 'poll_messages_from_agent': {
            const { timeoutSeconds } = toolCall.input as { timeoutSeconds?: number };
            await handlePollMessages(toolCall.toolCallId, addToolResult, agent.id, timeoutSeconds);
            break;
          }

          case 'create_sub_agent': {
            const { name, systemPrompt } = toolCall.input as { name: string; systemPrompt: string };
            handleCreateSubAgent(toolCall.toolCallId, name, systemPrompt, addToolResult);
            break;
          }

          case 'delete_sub_agent': {
            const { agentId } = toolCall.input as { agentId: string };
            handleDeleteSubAgent(toolCall.toolCallId, agentId, addToolResult);
            break;
          }

          default:
            addToolResult({
              tool: toolCall.toolName,
              toolCallId: toolCall.toolCallId,
              state: 'output-error',
              errorText: `Unknown tool: ${toolCall.toolName}`,
            });
        }
      } catch (err) {
        addToolResult({
          tool: toolCall.toolName,
          toolCallId: toolCall.toolCallId,
          state: 'output-error',
          errorText: err instanceof Error ? err.message : 'Tool execution failed',
        });
      }
    },
  });

  const handleSubmit = (message: PromptInputMessage) => {
    // If currently streaming or processing, stop instead
    if (status === 'streaming' || status === 'submitted') {
      stop();
      return;
    }

    const hasText = Boolean(message.text);
    if (!hasText) return;

    sendMessage({ text: message.text! });
    setInput('');
  };

  const isLoading = status === 'streaming' || status === 'submitted';

  const handleWakeup = useCallback(async () => {
    // Directly inject tool call + tool result to skip model decision-making delay
    try {
      // Get pending messages immediately (1ms timeout to return quickly if empty)
      const pendingMessages = await messageBus.waitForMessages(agent.id, 1);
      
      if (pendingMessages.length === 0) {
        console.log(`[Wakeup] No messages in queue for ${agent.name}`);
        return;
      }

      console.log(`[Wakeup] Injecting ${pendingMessages.length} message(s) for ${agent.name}`);
      
      // Generate a unique tool call ID
      const toolCallId = `wakeup-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      
      // Create the tool result data
      const toolResultData = {
        success: true,
        messageCount: pendingMessages.length,
        messages: pendingMessages.map(msg => ({
          from: msg.senderName,
          to: msg.recipientNames,
          content: msg.message,
          timestamp: msg.timestamp,
        })),
        timedOut: false,
      };

      // Create assistant message with tool call + tool result
      const newMessages = [
        ...messages,
        {
          id: `msg-${Date.now()}`,
          role: 'assistant' as const,
          parts: [
            {
              type: 'tool-poll_messages_from_agent' as const,
              toolCallId,
              state: 'input-available' as const,
              input: { timeoutSeconds: 0 },
            },
          ],
        },
      ];

      // Add the messages and trigger automatic continuation
      setMessages(newMessages);
      
      // Add tool result
      addToolResult({
        tool: 'poll_messages_from_agent',
        toolCallId,
        output: toolResultData,
      });
    } catch (error) {
      console.error(`[Wakeup] Error for ${agent.name}:`, error);
    }
  }, [agent.id, agent.name, messages, setMessages]);

  // Get global auto-wakeup setting
  const autoWakeupEnabled = useAgentStore((state) => state.autoWakeupEnabled);

  // Auto-wakeup: Check every 5 seconds if there are pending messages and agent is idle
  useEffect(() => {
    // Only set up interval if auto-wakeup is enabled
    if (!autoWakeupEnabled) {
      return;
    }

    const intervalId = setInterval(() => {
      // Check if agent has pending messages and is not currently processing
      const hasPendingMessages = messageBus.getQueueLength(agent.id) > 0;
      const isIdle = !isLoading;

      if (hasPendingMessages && isIdle) {
        console.log(`[Auto-wakeup] Agent ${agent.name} (${agent.id}) has ${messageBus.getQueueLength(agent.id)} pending message(s). Sending wakeup...`);
        handleWakeup();
      }
    }, 1000); // Check every 1 second

    return () => clearInterval(intervalId);
  }, [agent.id, agent.name, isLoading, handleWakeup, autoWakeupEnabled]);

  return (
    <Card className="flex flex-col h-full p-0 gap-0 rounded-none border-none">
      <AgentHeader
        agent={agent}
        onConfigClick={() => onConfigClick(agent.id)}
        onClearContext={() => onClearContext(agent.id)}
        onDelete={() => onDelete(agent.id)}
      />

      <AgentMessages
        messages={messages}
        agentName={agent.name}
        isLoading={isLoading}
        error={error}
      />

      <AgentInput
        input={input}
        onInputChange={setInput}
        onSubmit={handleSubmit}
        status={status}
        isLoading={isLoading}
      />
    </Card>
  );
}
