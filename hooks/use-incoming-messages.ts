import { useEffect, useCallback } from 'react';
import { messageBus } from '@/lib/message-bus';
import { Agent } from '@/lib/types';

/**
 * Hook for handling incoming messages from other agents
 * Automatically manages message queue and processing state
 */
export function useIncomingMessages(
  agentId: string,
  onMessage: (message: string, senderAgent: Agent) => void,
  isProcessing: boolean
) {
  // Notify message bus when agent becomes idle/busy
  useEffect(() => {
    if (isProcessing) {
      messageBus.markAgentBusy(agentId);
    } else {
      messageBus.markAgentIdle(agentId);
    }
  }, [agentId, isProcessing]);

  // Subscribe to incoming messages
  useEffect(() => {
    messageBus.subscribe(agentId, onMessage);
    
    return () => {
      messageBus.unsubscribe(agentId);
    };
  }, [agentId, onMessage]);

  // Cleanup queue on unmount
  useEffect(() => {
    return () => {
      messageBus.clearQueue(agentId);
    };
  }, [agentId]);
}

/**
 * Hook to send messages to other agents
 */
export function useSendMessageToAgent(senderAgent: Agent) {
  return useCallback((agentId: string, message: string) => {
    messageBus.sendMessage(agentId, message, senderAgent);
  }, [senderAgent.id]);
}

/**
 * Hook to get the current message queue length for an agent
 */
export function useMessageQueueLength(agentId: string) {
  // This would need to trigger re-renders, so we'd need to add event emitters
  // For now, just a simple getter
  return messageBus.getQueueLength(agentId);
}

