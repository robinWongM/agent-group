'use client';

import { useState, useEffect } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { Agent } from '@/lib/types';
import { useAgentStore } from '@/stores/agent-store';
import { useIncomingMessages, useSendMessageToAgent } from '@/hooks/use-incoming-messages';
import { Button } from '@/components/ui/button';
import { Card, CardFooter, CardHeader } from '@/components/ui/card';
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from '@/components/ai-elements/conversation';
import { Message, MessageContent, MessageAvatar } from '@/components/ai-elements/message';
import { Response } from '@/components/ai-elements/response';
import {
  PromptInput,
  PromptInputBody,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
  type PromptInputMessage,
} from '@/components/ai-elements/prompt-input';
import { MessageSquare } from 'lucide-react';

interface AgentPanelProps {
  agent: Agent;
  onDelete: (agentId: string) => void;
  onConfigClick: (agentId: string) => void;
  onClearContext: (agentId: string) => void;
}

// Tool call handlers
const handleListAgents = (toolCallId: string, addToolResult: any, currentAgentId: string) => {
  const agents = useAgentStore.getState().agents;
  const agentList = agents.map(a => ({
    id: a.id,
    name: a.name,
    systemPrompt: a.systemPrompt,
    isMainAgent: a.isMainAgent,
    isYou: a.id === currentAgentId, // Mark which agent is "you"
  }));

  addToolResult({
    tool: 'list_agents',
    toolCallId,
    output: { agents: agentList },
  });
};

const handleSendMessageToAgent = (
  toolCallId: string,
  agentIds: string[],
  message: string,
  addToolResult: any,
  sendToAgent: (agentId: string, message: string, senderAgentId: string) => void,
  currentAgentId: string
) => {
  const getAgentById = useAgentStore.getState().getAgentById;

  // Filter out self from the list
  const validAgentIds = agentIds.filter(id => id !== currentAgentId);

  if (validAgentIds.length === 0) {
    addToolResult({
      tool: 'send_message_to_agent',
      toolCallId,
      state: 'output-error',
      errorText: agentIds.length > 0
        ? 'You cannot send a message to yourself. Please select different agent(s).'
        : 'No valid agent IDs provided.',
    });
    return;
  }

  try {
    const targetAgents = [];
    const failedAgents = [];

    // Send message to each valid agent
    for (const agentId of validAgentIds) {
      try {
        sendToAgent(agentId, message, currentAgentId);
        const targetAgent = getAgentById(agentId);
        if (targetAgent) {
          targetAgents.push({
            id: targetAgent.id,
            name: targetAgent.name,
          });
        }
      } catch (error) {
        failedAgents.push({
          id: agentId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    const successCount = targetAgents.length;
    const failedCount = failedAgents.length;

    let resultMessage = '';
    if (successCount > 0) {
      const agentNames = targetAgents.map(a => `"${a.name}"`).join(', ');
      resultMessage = `Message sent to ${successCount} agent${successCount > 1 ? 's' : ''}: ${agentNames}. They will respond automatically.`;
    }
    if (failedCount > 0) {
      resultMessage += `\n${failedCount} agent${failedCount > 1 ? 's' : ''} failed to receive the message.`;
    }

    addToolResult({
      tool: 'send_message_to_agent',
      toolCallId,
      output: {
        success: successCount > 0,
        message: resultMessage,
        targetAgents,
        failedAgents: failedAgents.length > 0 ? failedAgents : undefined,
      },
    });
  } catch (error) {
    addToolResult({
      tool: 'send_message_to_agent',
      toolCallId,
      state: 'output-error',
      errorText: error instanceof Error ? error.message : 'Failed to send message',
    });
  }
};

const handleCreateSubAgent = (
  toolCallId: string,
  name: string,
  systemPrompt: string,
  addToolResult: any
) => {
  const createSubAgent = useAgentStore.getState().createSubAgent;
  const newAgent = createSubAgent(name, systemPrompt);

  addToolResult({
    tool: 'create_sub_agent',
    toolCallId,
    output: {
      success: true,
      message: `Created new sub-agent "${name}"`,
      agent: {
        id: newAgent.id,
        name: newAgent.name,
        systemPrompt: newAgent.systemPrompt,
      },
    },
  });
};

const handleDeleteSubAgent = (
  toolCallId: string,
  agentId: string,
  addToolResult: any
) => {
  const agents = useAgentStore.getState().agents;
  const deleteSubAgent = useAgentStore.getState().deleteSubAgent;
  const agentToDelete = agents.find(a => a.id === agentId);

  deleteSubAgent(agentId);

  addToolResult({
    tool: 'delete_sub_agent',
    toolCallId,
    output: {
      success: true,
      message: `Deleted sub-agent "${agentToDelete?.name || agentId}"`,
    },
  });
};

export function AgentPanel({
  agent,
  onDelete,
  onConfigClick,
  onClearContext,
}: AgentPanelProps) {
  const [input, setInput] = useState('');

  // Get functions from Zustand store
  const updateAgentMessages = useAgentStore((state) => state.updateAgentMessages);

  // Hook for sending messages to other agents
  const sendToAgent = useSendMessageToAgent(agent);

  // Convert persisted messages to UIMessage format
  const initialMessages = agent.messages;

  const { messages, sendMessage, status, error, addToolResult, stop } = useChat({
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
            handleListAgents(toolCall.toolCallId, addToolResult, agent.id);
            break;

          case 'send_message_to_agent': {
            const { agentIds, message } = toolCall.input as { agentIds: string[]; message: string };
            handleSendMessageToAgent(toolCall.toolCallId, agentIds, message, addToolResult, sendToAgent, agent.id);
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

  // Determine if agent is processing (busy)
  const isProcessing = status === 'streaming' || status === 'submitted';

  // Handle incoming messages from other agents using event bus
  useIncomingMessages(
    agent.id,
    (message: string, senderAgent: Agent) => {
      const text = `
Agent ${senderAgent.id} (${senderAgent.name}) invoked "send_message_to_agent" tool to sent you the following message:

${message}

===
If you need to respond, you should use the "send_message_to_agent" tool again. You can also chose to not respond.
        `.trim();
      sendMessage({ text });
    },
    isProcessing
  );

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

  return (
    <Card className="flex flex-col h-full p-0 gap-0">
      {/* Header */}
      <CardHeader className="flex items-center justify-between p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-lg">{agent.name}</h3>
          {agent.isMainAgent && (
            <span className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 px-2 py-1 rounded">
              Main
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onConfigClick(agent.id)}
            title="Configure agent"
          >
            ⚙️
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onClearContext(agent.id)}
            title="Clear conversation"
          >
            🗑️
          </Button>
          <Button
            variant="destructive"
            size="icon"
            onClick={() => onDelete(agent.id)}
            title="Delete agent"
          >
            ✕
          </Button>
        </div>
      </CardHeader>

      {/* Messages */}
      <Conversation className="flex-1">
        <ConversationContent className="px-4 py-0">
          {messages.length === 0 ? (
            <ConversationEmptyState
              title="Start a conversation"
              description={`Type a message below to chat with ${agent.name}`}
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
                      // Handle tool parts
                      const partType = part.type as string;
                      if (partType.startsWith('tool-')) {
                        // Tool call
                        if ('input' in part || 'providerExecuted' in part) {
                          const toolName = partType.replace('tool-', '');
                          return (
                            <div key={index} className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded p-2 text-xs">
                              <div className="font-semibold text-blue-700 dark:text-blue-300">
                                🔧 Tool: {toolName}
                              </div>
                              <div className="mt-1 text-blue-600 dark:text-blue-400">
                                {'input' in part ? JSON.stringify(part.input, null, 2) : 'Executing...'}
                              </div>
                            </div>
                          );
                        }
                        // Tool result
                        if ('output' in part && part.output) {
                          return (
                            <div key={index} className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded p-2 text-xs">
                              <div className="font-semibold text-green-700 dark:text-green-300">
                                ✓ Result:
                              </div>
                              <div className="mt-1 text-green-600 dark:text-green-400">
                                {typeof part.output === 'string' ? part.output : JSON.stringify(part.output, null, 2)}
                              </div>
                            </div>
                          );
                        }
                      }
                      return null;
                    })}
                  </MessageContent>
                </Message>
              ))}
              {isLoading && (
                <Message from="assistant">
                  <MessageContent variant="flat">
                    <div className="text-sm text-muted-foreground">Thinking...</div>
                  </MessageContent>
                </Message>
              )}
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

      <CardFooter className="p-0">
        {/* Input */}
        <div className="w-full p-4 border-t border-zinc-200 dark:border-zinc-800">
          <PromptInput onSubmit={handleSubmit}>
            <PromptInputBody>
              <PromptInputTextarea
                onChange={(e) => setInput(e.target.value)}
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


    </Card>
  );
}
