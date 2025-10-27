import { Agent } from "./types";

// Event bus for inter-agent messaging
type MessageHandler = (message: string, senderAgent: Agent) => void;
type QueuedMessage = { agentId: string; message: string; senderAgent: Agent };

class MessageBus {
  private listeners = new Map<string, MessageHandler>();
  private messageQueues = new Map<string, QueuedMessage[]>();
  private processingAgents = new Set<string>();

  subscribe(agentId: string, handler: MessageHandler) {
    this.listeners.set(agentId, handler);
    // Process any queued messages for this agent
    this.processQueue(agentId);
  }

  unsubscribe(agentId: string) {
    this.listeners.delete(agentId);
  }

  sendMessage(agentId: string, message: string, senderAgent: Agent) {
    const handler = this.listeners.get(agentId);
    
    if (!handler) {
      throw new Error(`Agent ${agentId} is not ready to receive messages`);
    }

    // Add to queue
    if (!this.messageQueues.has(agentId)) {
      this.messageQueues.set(agentId, []);
    }
    
    this.messageQueues.get(agentId)!.push({ agentId, message, senderAgent });
    
    // Process queue if not already processing
    if (!this.processingAgents.has(agentId)) {
      this.processQueue(agentId);
    }
  }

  markAgentBusy(agentId: string) {
    this.processingAgents.add(agentId);
  }

  markAgentIdle(agentId: string) {
    this.processingAgents.delete(agentId);
    // Process next message in queue if any
    this.processQueue(agentId);
  }

  private processQueue(agentId: string) {
    // Don't process if agent is busy
    if (this.processingAgents.has(agentId)) {
      return;
    }

    const queue = this.messageQueues.get(agentId);
    const handler = this.listeners.get(agentId);
    
    if (!queue || queue.length === 0 || !handler) {
      return;
    }

    // Get next message
    const nextMessage = queue.shift();
    if (nextMessage) {
      this.processingAgents.add(agentId);
      handler(nextMessage.message, nextMessage.senderAgent);
    }
  }

  getQueueLength(agentId: string): number {
    return this.messageQueues.get(agentId)?.length || 0;
  }

  clearQueue(agentId: string) {
    this.messageQueues.delete(agentId);
    this.processingAgents.delete(agentId);
  }
}

// Singleton instance
export const messageBus = new MessageBus();

