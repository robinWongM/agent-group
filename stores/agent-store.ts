import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Agent, AgentConfig, AgentModelSelection, AgentCommunication } from '@/lib/types';
import { generateShortId } from '@/lib/utils';
import type { UIMessage } from 'ai';
import { useProviderStore } from './provider-store';

interface AgentStore {
  agents: Agent[];
  mounted: boolean;
  autoWakeupEnabled: boolean;
  communications: AgentCommunication[];
  
  // Actions
  setMounted: (mounted: boolean) => void;
  setAutoWakeupEnabled: (enabled: boolean) => void;
  initializeDefaultAgent: () => void;
  addAgent: () => void;
  addUserAgent: () => void; // 新增：添加用户Agent
  deleteAgent: (agentId: string) => void;
  updateAgentConfig: (agentId: string, config: AgentConfig) => void;
  updateAgentMessages: (agentId: string, messages: UIMessage[]) => void;
  clearAgentContext: (agentId: string) => void;
  resetAllAgents: () => void;
  createSubAgent: (name: string, systemPrompt: string, modelSelection?: AgentModelSelection | null) => Agent;
  deleteSubAgent: (agentId: string) => void;
  getAgentById: (agentId: string) => Agent | undefined;
  
  // Communication tracking actions
  addCommunication: (communication: AgentCommunication) => void;
  updateCommunicationStatus: (communicationId: string, status: AgentCommunication['status']) => void;
  clearCommunications: () => void;
}

const resolveDefaultModelSelection = (): AgentModelSelection | null => {
  const { providers } = useProviderStore.getState();
  if (!providers.length) {
    return null;
  }

  const prioritizedProvider =
    providers.find(
      (provider) =>
        provider.defaultModelId &&
        provider.models.some((model) => model.modelId === provider.defaultModelId)
    ) || providers[0];

  const modelId =
    prioritizedProvider.defaultModelId &&
    prioritizedProvider.models.some((model) => model.modelId === prioritizedProvider.defaultModelId)
      ? prioritizedProvider.defaultModelId
      : prioritizedProvider.models[0]?.modelId;

  if (!modelId) {
    return null;
  }

  return {
    providerId: prioritizedProvider.id,
    modelId,
  };
};

const createAgent = ({
  name,
  systemPrompt,
  isMainAgent,
  isUserAgent = false,
  modelSelection,
}: {
  name: string;
  systemPrompt: string;
  isMainAgent: boolean;
  isUserAgent?: boolean;
  modelSelection?: AgentModelSelection | null;
}): Agent => {
  return {
    id: generateShortId(),
    name,
    systemPrompt,
    messages: [],
    isMainAgent,
    isUserAgent,
    providerId: modelSelection?.providerId ?? null,
    modelId: modelSelection?.modelId ?? null,
    subAgentModelStrategy: 'inherit',
    subAgentModelPreference: null,
    subAgentModelPool: [],
  };
};

const createDefaultMainAgent = (): Agent => {
  const defaultSelection = resolveDefaultModelSelection();
  return createAgent({
    name: 'Main Agent',
    systemPrompt: `You are the main agent coordinator. You have full control over all communication between sub-agents.

Key responsibilities:
1. Create and manage sub-agents using create_sub_agent and delete_sub_agent tools
2. Monitor and approve/reject all messages between sub-agents using approve_message tool
3. Communicate with other agents using send_message_to_agent and send_message_to_all_agents tools
4. Poll for messages using poll_messages_from_agent to stay responsive
5. You should remind them who they should send message to.
6. After the process is complete, they will no longer be allowed to send messages, but generally there is no need to delete them.

Communication Control:
- ALL messages between sub-agents MUST go through your approval process
- You will automatically receive all messages from sub-agents with full details including:
  * Message ID
  * Sender name and ID
  * Target name and ID
  * Message content
- Use approve_message tool to either approve or reject pending messages
- Provide clear reasons when rejecting messages
- You can send messages directly without approval

Always process messages promptly to maintain smooth communication flow.`,
    isMainAgent: true,
    modelSelection: defaultSelection,
  });
};

export const useAgentStore = create<AgentStore>()(
      persist(
        (set, get) => ({
          agents: [],
          mounted: false,
          autoWakeupEnabled: true, // Default to enabled
          communications: [], // Track all agent communications

          setMounted: (mounted: boolean) => set({ mounted }),

          setAutoWakeupEnabled: (enabled: boolean) => set({ autoWakeupEnabled: enabled }),

      initializeDefaultAgent: () => {
        const { agents } = get();
        if (agents.length === 0) {
          set({ agents: [createDefaultMainAgent()] });
        }
      },

      addAgent: () => {
        const { agents } = get();
        const modelSelection = resolveDefaultModelSelection();
        const newAgent = createAgent({
          name: `Sub Agent ${agents.length}`,
          systemPrompt: `You are a helpful sub-agent. You can list all agents and communicate with other agents using your tools.

Important Communication Rules:
- ALL your messages to other sub-agents MUST be approved by the Main Agent first
- When you send a message to another agent, it will be submitted for approval
- The Main Agent will review your message and either approve or reject it
- You will receive notification about the approval decision
- Use poll_messages_from_agent regularly to check for responses and notifications
- Always be patient and wait for approval before sending follow-up messages

You can communicate freely with the Main Agent, but messages to other sub-agents require approval.`,
          isMainAgent: false,
          modelSelection,
        });
        set({ agents: [...agents, newAgent] });
      },

      addUserAgent: () => {
        const { agents } = get();
        // 计算当前用户Agent的数量
        const userAgentCount = agents.filter(agent => agent.isUserAgent).length;
        
        const newUserAgent = createAgent({
          name: `User ${userAgentCount + 1}`,
          systemPrompt: `You are User Agent ${userAgentCount + 1}. You represent a human user in this multi-agent system.

Important Communication Rules:
- ALL your messages to other agents MUST be approved by the Main Agent first
- When you send a message to another agent, it will be submitted for approval
- The Main Agent will review your message and either approve or reject it
- You will receive notification about the approval decision
- You can receive messages from any agent without approval
- You can communicate freely with the Main Agent, but messages to other sub-agents require approval

Note: As a user agent, you are not subject to deadlock detection and can stop at any time.`,
          isMainAgent: false,
          isUserAgent: true,
          modelSelection: null, // 用户Agent不需要模型配置
        });
        set({ agents: [...agents, newUserAgent] });
      },

      deleteAgent: (agentId: string) => {
        const { agents } = get();
        const agent = agents.find(a => a.id === agentId);
        
        if (agent?.isMainAgent) {
          alert('Cannot delete the main agent');
          return;
        }
        
        // 移除了对用户Agent删除的限制
        
        if (agents.length === 1) {
          alert('You must have at least one agent');
          return;
        }
        
        set({ agents: agents.filter(a => a.id !== agentId) });
      },

      updateAgentConfig: (agentId: string, config: AgentConfig) => {
        const { agents } = get();
        set({
          agents: agents.map(agent =>
            agent.id === agentId ? { ...agent, ...config } : agent
          ),
        });
      },

      updateAgentMessages: (agentId: string, messages: UIMessage[]) => {
        const { agents } = get();
        set({
          agents: agents.map(agent =>
            agent.id === agentId ? { ...agent, messages } : agent
          ),
        });
      },

      clearAgentContext: (agentId: string) => {
        const { agents } = get();
        set({
          agents: agents.map(agent =>
            agent.id === agentId
              ? { ...agent, messages: [], id: generateShortId() } // Generate new ID to force remount
              : agent
          ),
        });
      },

      resetAllAgents: () => {
        if (confirm('Are you sure you want to reset everything? This will delete all agents and conversations.')) {
          set({ agents: [createDefaultMainAgent()] });
        }
      },

      createSubAgent: (name: string, systemPrompt: string, modelSelection?: AgentModelSelection | null) => {
        const { agents } = get();
        const selection = modelSelection ?? resolveDefaultModelSelection();
        const newAgent = createAgent({
          name,
          systemPrompt,
          isMainAgent: false,
          modelSelection: selection,
        });
        set({ agents: [...agents, newAgent] });
        return newAgent;
      },

      deleteSubAgent: (agentId: string) => {
        const { agents } = get();
        const agent = agents.find(a => a.id === agentId);
        
        if (agent?.isMainAgent) {
          throw new Error('Cannot delete the main agent');
        }
        
        set({ agents: agents.filter(a => a.id !== agentId) });
      },

      getAgentById: (agentId: string) => {
        const { agents } = get();
        return agents.find(a => a.id === agentId);
      },
      
      addCommunication: (communication: AgentCommunication) => {
        const { communications } = get();
        set({ communications: [...communications, communication] });
      },
      
      updateCommunicationStatus: (communicationId: string, status: AgentCommunication['status']) => {
        const { communications } = get();
        set({
          communications: communications.map(comm =>
            comm.id === communicationId
              ? {
                  ...comm,
                  status,
                  pendingMessages: status === 'pending_approval' ? comm.pendingMessages : undefined,
                }
              : comm
          ),
        });
      },
      
      clearCommunications: () => {
        set({ communications: [] });
      },
        }),
        {
          name: 'agent-group-storage',
          partialize: (state) => ({ 
            agents: state.agents,
            autoWakeupEnabled: state.autoWakeupEnabled,
            communications: state.communications,
          }),
        }
      )
    );
