import { messageBus } from '@/lib/message-bus';
import { useAgentStore } from '@/stores/agent-store';

// Base state reflects the agent's intrinsic activity driven by generation/IO:
// - 'idle': not actively generating
// - 'generating': actively producing/handling content
// For the User Agent, we treat "receiving/reading" as generating to avoid false deadlocks.
type BaseAgentState = 'idle' | 'generating';

// Effective state overlays the "polling" edge when the agent is explicitly
// waiting for messages (via poll tool), regardless of base activity.
// This separation lets different subsystems set base vs polling without
// stomping on each other, and deadlock detection relies on the effective state.
type EffectiveAgentState = BaseAgentState | 'polling';

interface AgentStateRecord {
  isMainAgent: boolean;
  isUserAgent: boolean;
  baseState: BaseAgentState;
  effectiveState: EffectiveAgentState;
  isPolling: boolean;
}

class AgentActivityTracker {
  private agentStates = new Map<string, AgentStateRecord>();
  private reminderSent = false;
  private initialized = false;
  // Grace window after an agent enters polling to avoid transient false positives
  private pollGraceUntil = new Map<string, number>();

  // Register an agent. For User Agent, initialize as generating so main agent
  // polling doesn't immediately consider it stalled before it reacts to messages.
  registerAgent(agentId: string, isMainAgent: boolean, isUserAgent: boolean = false) {
    // Lazy wire up message bus callback once
    if (!this.initialized) {
      messageBus.setOnMessageQueued((targetAgentId) => {
        const record = this.agentStates.get(targetAgentId);
        if (!record) return;
        // 用户Agent在收到消息时应切换为 generating，且结束 poll
        if (record.isUserAgent) {
          record.baseState = 'generating';
          record.isPolling = false;
          this.refreshEffectiveState(targetAgentId, record);
        }
      });
      this.initialized = true;
    }
    const existing = this.agentStates.get(agentId);
    if (existing) {
      existing.isMainAgent = isMainAgent;
      existing.isUserAgent = isUserAgent;
      return;
    }

    this.agentStates.set(agentId, {
      isMainAgent,
      isUserAgent,
      // 用户Agent初始为 generating 状态；其它Agent初始为 idle
      baseState: isUserAgent ? 'generating' : 'idle',
      effectiveState: isUserAgent ? 'generating' : 'idle',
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
    // Apply a short grace period when entering polling to avoid race-based deadlock warnings
    if (isPolling) {
      this.pollGraceUntil.set(agentId, Date.now() + 300);
    } else {
      this.pollGraceUntil.delete(agentId);
    }
    this.refreshEffectiveState(agentId, record);
  }

  // Compute the effective state: if polling, it takes precedence over base.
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
    console.log("dead lock not happen:", structuredClone([ ...this.agentStates.entries() ]));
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

    // Skip detection during the short grace period after main enters polling
    const graceUntil = this.pollGraceUntil.get(mainAgent.id) ?? 0;
    if (Date.now() < graceUntil) {
      this.reminderSent = false;
      return;
    }

    // 排除主Agent，其它Agent（包括用户Agent）参与死锁检测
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

    // If there are any queued messages for any agent (especially main), progress is possible -> no deadlock
    const anyQueued = agents.some((a) => messageBus.getQueueLength(a.id) > 0);
    if (anyQueued) {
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

    console.log(`dead lock happen`, structuredClone([ ...this.agentStates.entries() ]));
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
