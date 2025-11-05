import { messageBus } from '@/lib/message-bus';
import { useAgentStore } from '@/stores/agent-store';

type BaseAgentState = 'idle' | 'generating';
type EffectiveAgentState = BaseAgentState | 'polling';

interface AgentStateRecord {
  isMainAgent: boolean;
  baseState: BaseAgentState;
  effectiveState: EffectiveAgentState;
  isPolling: boolean;
}

class AgentActivityTracker {
  private agentStates = new Map<string, AgentStateRecord>();
  private reminderSent = false;

  registerAgent(agentId: string, isMainAgent: boolean) {
    const existing = this.agentStates.get(agentId);
    if (existing) {
      existing.isMainAgent = isMainAgent;
      return;
    }

    this.agentStates.set(agentId, {
      isMainAgent,
      baseState: 'idle',
      effectiveState: 'idle',
      isPolling: false,
    });

    this.checkForDeadlock();
  }

  unregisterAgent(agentId: string) {
    if (this.agentStates.delete(agentId)) {
      this.checkForDeadlock();
    }
  }

  updateBaseState(agentId: string, state: BaseAgentState) {
    const record = this.agentStates.get(agentId);
    if (!record || record.baseState === state) {
      return;
    }

    record.baseState = state;
    this.refreshEffectiveState(agentId, record);
  }

  setPolling(agentId: string, isPolling: boolean) {
    const record = this.agentStates.get(agentId);
    if (!record || record.isPolling === isPolling) {
      return;
    }

    record.isPolling = isPolling;
    this.refreshEffectiveState(agentId, record);
  }

  private refreshEffectiveState(agentId: string, record: AgentStateRecord) {
    const nextState: EffectiveAgentState = record.isPolling ? 'polling' : record.baseState;

    if (record.effectiveState === nextState) {
      return;
    }

    record.effectiveState = nextState;
    this.checkForDeadlock();
  }

  private checkForDeadlock() {
    const { agents } = useAgentStore.getState();
    if (!agents.length) {
      this.reminderSent = false;
      return;
    }

    const mainAgent = agents.find((agent) => agent.isMainAgent);
    if (!mainAgent) {
      this.reminderSent = false;
      return;
    }

    const mainAgentRecord = this.agentStates.get(mainAgent.id);
    if (!mainAgentRecord || mainAgentRecord.effectiveState !== 'polling') {
      this.reminderSent = false;
      return;
    }

    // 排除主Agent（但包括用户Agent）
    const otherAgents = agents.filter((agent) => agent.id !== mainAgent.id);
    const allOthersStalled = otherAgents.every((agent) => {
      const record = this.agentStates.get(agent.id);
      if (!record) {
        return false;
      }

      return record.effectiveState === 'polling' || record.effectiveState === 'idle';
    });

    // 如果没有其他Agent，则不检查死锁
    if (otherAgents.length === 0) {
      this.reminderSent = false;
      return;
    }

    if (!allOthersStalled) {
      this.reminderSent = false;
      return;
    }

    if (this.reminderSent) {
      return;
    }

    const mainAgentId = messageBus.getMainAgentId();
    if (!mainAgentId) {
      return;
    }

    const reminderMessage =
      '<system-reminder>目前所有的 Agent 都处于阻塞状态，因此我需要唤醒你。如果你此时调用 poll_messages_from_agent 工具，就会导致死锁，因此你需要确定为什么会导致这个死锁，如何解决来让我们的流程能进行下去。（有一种常见情况是，子 Agent 没有调用发消息工具来进行发消息，这时则应该提醒子 Agent）</system-reminder>';

    messageBus.sendMessage(
      mainAgentId,
      'system',
      'System',
      reminderMessage,
      [mainAgent.name]
    );

    this.reminderSent = true;
  }
}

export const agentActivityTracker = new AgentActivityTracker();
