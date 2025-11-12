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
  // 为用户Agent添加目标选择状态
  const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>([]);

  // Get functions from Zustand store
  const updateAgentMessages = useAgentStore((state) => state.updateAgentMessages);

  // Convert persisted messages to UIMessage format
  const initialMessages = agent.messages;

  const provider = useProviderStore((state) =>
    agent.providerId ? state.providers.find((item) => item.id === agent.providerId) : undefined
  );

  // 用户Agent不需要provider配置
  const isUserAgent = agent.isUserAgent || false;

  // 当组件挂载或可用Agent变化时，为用户Agent设置默认目标
  useEffect(() => {
    if (isUserAgent && selectedTargetIds.length === 0) {
      const { agents } = useAgentStore.getState();
      const otherAgents = agents.filter(a => a.id !== agent.id);
      const mainAgent = otherAgents.find(a => a.isMainAgent);
      
      if (mainAgent) {
        setSelectedTargetIds([mainAgent.id]);
      } else if (otherAgents.length > 0) {
        setSelectedTargetIds([otherAgents[0].id]);
      }
    }
  }, [isUserAgent, selectedTargetIds.length, agent.id]);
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
    // 用户Agent不需要provider配置
    if (isUserAgent) {
      return null;
    }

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
  }, [provider, agent.modelId, decryptedApiKey, apiKeyLoading, apiKeyError, isUserAgent]);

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

  // 用户Agent不需要chat transport
  const chatTransport = useMemo(
    () =>
      isUserAgent 
        ? null 
        : new DefaultChatTransport({
            api: '/api/chat',
            body: () => transportBodyRef.current,
          }),
    [isUserAgent]
  );

  // 为用户Agent创建虚拟的sendMessage函数
  const virtualSendMessage = useCallback(() => {
    // 用户Agent不需要实际的sendMessage，只记录日志
    console.log(`[User Agent ${agent.name}] Message send attempted (virtual)`);
  }, [isUserAgent, agent.name]);

  const { messages, sendMessage: originalSendMessage, status, error, addToolResult, stop, setMessages } = useChat({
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
      // 用户Agent不执行工具调用
      if (isUserAgent) {
        return;
      }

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
    agentActivityTracker.registerAgent(agent.id, agent.isMainAgent, isUserAgent);
    return () => {
      agentActivityTracker.unregisterAgent(agent.id);
    };
  }, [agent.id, agent.isMainAgent, isUserAgent]);

  useEffect(() => {
    // 用户Agent的状态由自定义逻辑管理，不受 useChat 的状态影响
    if (isUserAgent) {
      return;
    }
    const isGenerating = status === 'streaming' || status === 'submitted';
    agentActivityTracker.updateBaseState(agent.id, isGenerating ? 'generating' : 'idle');
  }, [agent.id, status, isUserAgent]);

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

    // 如果是用户Agent，直接发送消息到消息总线
    if (isUserAgent) {
      // 获取所有其他Agent
      const { agents } = useAgentStore.getState();
      const otherAgents = agents.filter(a => a.id !== agent.id);
      
      if (otherAgents.length === 0) {
        alert('No other agents available to communicate with');
        return;
      }

      // 检查是否选择了目标
      if (selectedTargetIds.length === 0) {
        alert('Please select at least one target agent');
        return;
      }

      // 找到所有选中的目标Agent
      const targetAgents = otherAgents.filter(a => selectedTargetIds.includes(a.id));
      
      if (targetAgents.length > 0) {
        // 检查是否包含主Agent
        const mainAgent = targetAgents.find(a => a.isMainAgent);
        const nonMainAgents = targetAgents.filter(a => !a.isMainAgent);
        
        // 添加到消息列表
        const targetNames = targetAgents.map(a => a.name).join(', ');
        const newMessage = {
          id: generateId(),
          role: 'user' as const,
          parts: [
            {
              type: 'text' as const,
              text: `To ${targetNames}: ${message.text!}`,
            },
          ],
          createdAt: new Date(),
        };
        // 统一依据当前会话消息更新显示与持久化，避免刷新后丢失
        const updatedMessages = [...messages, newMessage];
        setMessages(updatedMessages);
        updateAgentMessages(agent.id, updatedMessages);
        
        // 如果有主Agent作为目标，直接发送给主Agent（不需要批准）
        if (mainAgent) {
          messageBus.sendMessage(
            mainAgent.id,
            agent.id,
            agent.name,
            message.text!,
            [mainAgent.name] // 应该是接收者的名字，不是发送者的名字
          );
        }
        
        // 如果有非主Agent作为目标，需要批准
        if (nonMainAgents.length > 0) {
          const targetAgentInfos = nonMainAgents.map(a => ({
            id: a.id,
            name: a.name,
          }));
          
          // 使用submitMessagesForApproval方法支持多目标
          messageBus.submitMessagesForApproval(
            agent.id,
            agent.name,
            targetAgentInfos,
            message.text!
          );
        }
        
        // User Agent 发送消息后切换为 poll 状态，等待回复
        agentActivityTracker.setPolling(agent.id, true);
      }
    } else {
      (originalSendMessage || virtualSendMessage)({ text: message.text! });
    }
    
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

      // For user agents, display messages in a similar way to other agents
      if (isUserAgent) {
        // User Agent 接收消息时：切换为 generating，并结束 poll
        agentActivityTracker.updateBaseState(agent.id, 'generating');
        agentActivityTracker.setPolling(agent.id, false);
        
        // Create a message showing poll results
        const pollResultMessage = {
          id: generateId(),
          role: 'assistant' as const,
          parts: [
            {
              type: 'tool-poll_messages_from_agent' as const,
              toolCallId,
              state: 'output-available' as const,
              input: { timeoutSeconds: 0 },
              output: toolResultData,
            },
          ],
          createdAt: new Date(),
        };
        
        // Also add individual messages for better readability（展示所有发给用户的消息）
        const individualMessages = pendingMessages.map(msg => ({
          id: generateId(),
          role: 'assistant' as const,
          parts: [
            {
              type: 'text' as const,
              // 规范化换行，避免仅显示最后一行的问题（处理 \r 或 \r\n）
              text: (() => {
                const normalized = (msg.message ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
                return `[From ${msg.senderName}]: ${normalized}`;
              })(),
            },
          ],
          createdAt: new Date(msg.timestamp),
        }));
        const updatedMessages = [...messages, pollResultMessage, ...individualMessages];
        setMessages(updatedMessages);
        updateAgentMessages(agent.id, updatedMessages);
      } else {
        // Add the messages and trigger automatic continuation
        setMessages(newMessages);
        
        // Add tool result
        addToolResult({
          tool: 'poll_messages_from_agent',
          toolCallId,
          output: toolResultData,
        });
      }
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
          recipients: pending.recipients.map((recipient) => ({
            id: recipient.id,
            name: recipient.name,
          })),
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
      const matchingComm = store.communications.find(
        (comm) =>
          comm.status === 'pending_approval' &&
          comm.pendingMessages?.some((pending) => pending.id === messageId)
      );

      if (matchingComm) {
        store.updateCommunicationStatus(matchingComm.id, 'approved');
      }
    };

    const handleRejection = (messageId: string) => {
      const store = useAgentStore.getState();
      const matchingComm = store.communications.find(
        (comm) =>
          comm.status === 'pending_approval' &&
          comm.pendingMessages?.some((pending) => pending.id === messageId)
      );

      if (matchingComm) {
        store.updateCommunicationStatus(matchingComm.id, 'rejected');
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
        // 为用户Agent提供目标选择功能
        availableAgents={isUserAgent ? (() => {
          const { agents } = useAgentStore.getState();
          return agents.filter(a => a.id !== agent.id);
        })() : undefined}
        selectedTargetIds={selectedTargetIds}
        onTargetChange={setSelectedTargetIds}
      />
    </Card>
  );
}
