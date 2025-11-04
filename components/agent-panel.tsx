'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, generateId, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { Agent } from '@/lib/types';
import { useAgentStore } from '@/stores/agent-store';
import { useProviderStore } from '@/stores/provider-store';
import { useDecryptedApiKey } from '@/hooks/use-decrypted-api-key';
import { messageBus } from '@/lib/message-bus';
import { agentActivityTracker } from '@/lib/agent-activity-tracker';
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
  handleApproveMessage,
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

  const provider = useProviderStore((state) =>
    agent.providerId ? state.providers.find((item) => item.id === agent.providerId) : undefined
  );
  const { apiKey: decryptedApiKey, loading: apiKeyLoading, error: apiKeyError } = useDecryptedApiKey(
    agent.providerId
  );

  const providerPayload = useMemo(() => {
    if (!provider || !agent.modelId || !decryptedApiKey) {
      return null;
    }

    const baseUrl = provider.baseUrl?.trim();
    if (!baseUrl) {
      return null;
    }

    return {
      providerId: provider.id,
      providerName: provider.name,
      baseUrl,
      modelId: agent.modelId,
      apiKey: decryptedApiKey,
      sdkPackage: provider.sdkPackage,
    };
  }, [provider, agent.modelId, decryptedApiKey]);

  const disabledReason = useMemo(() => {
    if (!provider) {
      return 'Select an LLM provider in the agent settings.';
    }

    if (!agent.modelId) {
      return 'Select a model for this agent.';
    }

    const baseUrl = provider.baseUrl?.trim();
    if (!baseUrl) {
      return 'Provide a base URL for the selected provider.';
    }

    if (!provider.encryptedApiKey) {
      return 'Add an API key for this provider.';
    }

    if (apiKeyLoading) {
      return 'Decrypting provider API key...';
    }

    if (!decryptedApiKey) {
      return apiKeyError ?? 'Unable to decrypt the provider API key.';
    }

    return null;
  }, [provider, agent.modelId, decryptedApiKey, apiKeyLoading, apiKeyError]);

  const configurationErrorMessage = useMemo(() => {
    if (!disabledReason) return null;
    if (disabledReason === 'Decrypting provider API key...') {
      return null;
    }
    return disabledReason;
  }, [disabledReason]);

  const configurationError = useMemo(
    () => (configurationErrorMessage ? new Error(configurationErrorMessage) : null),
    [configurationErrorMessage]
  );

  const transportBody = useMemo(
    () => ({
      config: {
        systemPrompt: agent.systemPrompt,
        isMainAgent: agent.isMainAgent,
        agentId: agent.id,
        agentName: agent.name,
        provider: providerPayload,
      },
    }),
    [agent.systemPrompt, agent.isMainAgent, agent.id, agent.name, providerPayload]
  );

  // Store transportBody in a ref so the transport function can read the latest value
  const transportBodyRef = useRef(transportBody);
  transportBodyRef.current = transportBody;

  const chatTransport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
        body: () => transportBodyRef.current,
      }),
    [] // Empty deps - transport instance stays the same, but body function reads current ref value
  );

  const { messages, sendMessage, status, error, addToolResult, stop, setMessages } = useChat({
    id: agent.id,
    messages: initialMessages, // Initialize with persisted messages
    transport: chatTransport,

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
            await handlePollMessages(toolCall.toolCallId, addToolResult, agent.id);
            break;
          }

          case 'create_sub_agent': {
            const { name, systemPrompt } = toolCall.input as { name: string; systemPrompt: string };
            handleCreateSubAgent(toolCall.toolCallId, name, systemPrompt, addToolResult, agent.id);
            break;
          }

          case 'delete_sub_agent': {
            const { agentId } = toolCall.input as { agentId: string };
            handleDeleteSubAgent(toolCall.toolCallId, agentId, addToolResult);
            break;
          }

          case 'approve_message': {
            const { messageId, action, reason } = toolCall.input as { messageId: string; action: 'approve' | 'reject'; reason?: string };
            handleApproveMessage(toolCall.toolCallId, messageId, action, reason, addToolResult);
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

  useEffect(() => {
    agentActivityTracker.registerAgent(agent.id, agent.isMainAgent);
    return () => {
      agentActivityTracker.unregisterAgent(agent.id);
    };
  }, [agent.id, agent.isMainAgent]);

  useEffect(() => {
    const isGenerating = status === 'streaming' || status === 'submitted';
    agentActivityTracker.updateBaseState(agent.id, isGenerating ? 'generating' : 'idle');
  }, [agent.id, status]);

  const handleSubmit = (message: PromptInputMessage) => {
    if (disabledReason) {
      return;
    }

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

  const handleWakeup = useCallback(() => {
    // Directly inject tool call + tool result to skip model decision-making delay
    try {
      // Get pending messages immediately (synchronous, no waiting)
      const pendingMessages = messageBus.getMessages(agent.id);
      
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
        ...(messages.length > 0 ? messages : [{
          id: generateId(),
          role: 'user' as const,
          parts: [
            {
              type: 'text' as const,
              text: 'Wake up!',
            },
          ],
        }]),
        {
          id: generateId(),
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
  }, [agent.id, agent.name, messages, setMessages, addToolResult]);

  // Get global auto-wakeup setting
  const autoWakeupEnabled = useAgentStore((state) => state.autoWakeupEnabled);

  // Set main agent ID in message bus when agent is main agent
  useEffect(() => {
    if (agent.isMainAgent) {
      messageBus.setMainAgentId(agent.id);
    }
  }, [agent.id, agent.isMainAgent]);

  // Rehydrate pending approvals after reload so approvals can be processed
  useEffect(() => {
    if (!agent.isMainAgent) {
      return;
    }

    const store = useAgentStore.getState();
    const pendingCommunications = store.communications.filter(
      (comm) => comm.status === 'pending_approval' && comm.pendingMessages?.length
    );

    pendingCommunications.forEach((comm) => {
      comm.pendingMessages?.forEach((pending) => {
        messageBus.restorePendingMessage({
          id: pending.id,
          senderId: comm.senderId,
          senderName: comm.senderName,
          targetAgentId: pending.targetAgentId,
          targetAgentName: pending.targetAgentName,
          message: comm.message,
          timestamp: pending.timestamp ?? comm.timestamp,
          status: 'pending',
        });
      });
    });
  }, [agent.isMainAgent]);

  // Initialize main agent ID in message bus when component mounts
  useEffect(() => {
    const agents = useAgentStore.getState().agents;
    const mainAgent = agents.find(a => a.isMainAgent);
    if (mainAgent) {
      messageBus.setMainAgentId(mainAgent.id);
    }
  }, []);

  // Set up approval callbacks for message bus
  useEffect(() => {
    const handleApproval = (messageId: string) => {
      // Find the communication that corresponds to this message ID
      const store = useAgentStore.getState();
      const pendingMessage = messageBus.getPendingMessage(messageId);
      
      if (pendingMessage) {
        // Find the communication with matching sender, recipient, and message content
        const matchingComm = store.communications.find(comm =>
          comm.senderId === pendingMessage.senderId &&
          comm.recipientIds.includes(pendingMessage.targetAgentId) &&
          comm.message === pendingMessage.message &&
          comm.status === 'pending_approval'
        );
        
        if (matchingComm) {
          store.updateCommunicationStatus(matchingComm.id, 'approved');
        }
      }
    };

    const handleRejection = (messageId: string) => {
      const pendingMessage = messageBus.getPendingMessage(messageId);
      
      if (pendingMessage) {
        const store = useAgentStore.getState();
        const matchingComm = store.communications.find(comm =>
          comm.senderId === pendingMessage.senderId &&
          comm.recipientIds.includes(pendingMessage.targetAgentId) &&
          comm.message === pendingMessage.message &&
          comm.status === 'pending_approval'
        );
        
        if (matchingComm) {
          store.updateCommunicationStatus(matchingComm.id, 'rejected');
        }
      }
    };

    // Set up callbacks
    messageBus.setApprovalCallbacks(handleApproval, handleRejection);

    // Cleanup
    return () => {
      messageBus.setApprovalCallbacks(undefined, undefined);
    };
  }, []);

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
        error={error ?? configurationError}
      />

      <AgentInput
        input={input}
        onInputChange={setInput}
        onSubmit={handleSubmit}
        status={status}
        isLoading={isLoading}
        disabledReason={disabledReason}
      />
    </Card>
  );
}
