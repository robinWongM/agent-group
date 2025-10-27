import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Agent, AgentConfig, AgentModelSelection } from '@/lib/types';
import { generateShortId } from '@/lib/utils';
import type { UIMessage } from 'ai';
import { useProviderStore } from './provider-store';

interface AgentStore {
  agents: Agent[];
  mounted: boolean;
  autoWakeupEnabled: boolean;
  
  // Actions
  setMounted: (mounted: boolean) => void;
  setAutoWakeupEnabled: (enabled: boolean) => void;
  initializeDefaultAgent: () => void;
  addAgent: () => void;
  deleteAgent: (agentId: string) => void;
  updateAgentConfig: (agentId: string, config: AgentConfig) => void;
  updateAgentMessages: (agentId: string, messages: UIMessage[]) => void;
  clearAgentContext: (agentId: string) => void;
  resetAllAgents: () => void;
  createSubAgent: (name: string, systemPrompt: string, modelSelection?: AgentModelSelection | null) => Agent;
  deleteSubAgent: (agentId: string) => void;
  getAgentById: (agentId: string) => Agent | undefined;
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
  modelSelection,
}: {
  name: string;
  systemPrompt: string;
  isMainAgent: boolean;
  modelSelection?: AgentModelSelection | null;
}): Agent => {
  return {
    id: generateShortId(),
    name,
    systemPrompt,
    messages: [],
    isMainAgent,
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
    systemPrompt: `You are the main agent coordinator. You can create sub-agents, delete them, list all agents, and communicate with other agents using your tools.`,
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
          systemPrompt: `You are a helpful sub-agent. You can list all agents and communicate with other agents using your tools.`,
          isMainAgent: false,
          modelSelection,
        });
        set({ agents: [...agents, newAgent] });
      },

      deleteAgent: (agentId: string) => {
        const { agents } = get();
        const agent = agents.find(a => a.id === agentId);
        
        if (agent?.isMainAgent) {
          alert('Cannot delete the main agent');
          return;
        }
        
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
        }),
        {
          name: 'agent-group-storage',
          partialize: (state) => ({ 
            agents: state.agents,
            autoWakeupEnabled: state.autoWakeupEnabled,
          }),
        }
      )
    );
