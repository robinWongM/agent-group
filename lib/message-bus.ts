// Message queue entry
interface QueuedMessage {
  senderId: string;
  senderName: string;
  message: string;
  timestamp: number;
  recipientNames: string[]; // List of all recipients (like CC in email)
}

// Pending receiver (waiting for messages)
interface PendingReceiver {
  resolve: (messages: QueuedMessage[]) => void;
  reject: (error: Error) => void;
}

class MessageBus {
  private messageQueues = new Map<string, QueuedMessage[]>();
  private pendingReceivers = new Map<string, PendingReceiver>();

  /**
   * Send a message to an agent's queue
   */
  sendMessage(targetAgentId: string, senderId: string, senderName: string, message: string, recipientNames: string[]) {
    // Initialize queue if needed
    if (!this.messageQueues.has(targetAgentId)) {
      this.messageQueues.set(targetAgentId, []);
    }

    // Add message to queue
    const queuedMessage: QueuedMessage = {
      senderId,
      senderName,
      message,
      timestamp: Date.now(),
      recipientNames,
    };
    this.messageQueues.get(targetAgentId)!.push(queuedMessage);

    // If there's a pending receiver, resolve it immediately
    const pendingReceiver = this.pendingReceivers.get(targetAgentId);
    if (pendingReceiver) {
      const messages = this.messageQueues.get(targetAgentId)!;
      this.messageQueues.set(targetAgentId, []); // Clear queue
      this.pendingReceivers.delete(targetAgentId);
      pendingReceiver.resolve(messages);
    }
  }

  /**
   * Wait for messages. Returns a promise that resolves when messages are available.
   * If messages already exist in queue, resolves immediately.
   * Otherwise, waits for new messages with optional timeout.
   * @param agentId The agent ID
   * @param timeoutMs Timeout in milliseconds. If 0 or undefined, waits indefinitely.
   */
  waitForMessages(agentId: string, timeoutMs?: number): Promise<QueuedMessage[]> {
    // If there are already messages in the queue, return them immediately
    const queue = this.messageQueues.get(agentId);
    if (queue && queue.length > 0) {
      const messages = [...queue];
      this.messageQueues.set(agentId, []); // Clear queue
      return Promise.resolve(messages);
    }

    // Otherwise, create a pending receiver that will be resolved when messages arrive
    return new Promise((resolve, reject) => {
      // If there's already a pending receiver, reject it (only one receiver at a time)
      const existingReceiver = this.pendingReceivers.get(agentId);
      if (existingReceiver) {
        existingReceiver.reject(new Error('Another receive operation is already in progress'));
      }

      this.pendingReceivers.set(agentId, { resolve, reject });

      // Set up timeout if specified
      if (timeoutMs && timeoutMs > 0) {
        const timeoutId = setTimeout(() => {
          const pendingReceiver = this.pendingReceivers.get(agentId);
          if (pendingReceiver) {
            this.pendingReceivers.delete(agentId);
            // Resolve with empty array on timeout
            resolve([]);
          }
        }, timeoutMs);

        // Store timeout ID so we can clear it if messages arrive
        const originalResolve = resolve;
        const originalReject = reject;
        
        this.pendingReceivers.set(agentId, {
          resolve: (messages: QueuedMessage[]) => {
            clearTimeout(timeoutId);
            originalResolve(messages);
          },
          reject: (error: Error) => {
            clearTimeout(timeoutId);
            originalReject(error);
          },
        });
      }
    });
  }

  /**
   * Cancel a pending receive operation
   */
  cancelWaitForMessages(agentId: string) {
    const pendingReceiver = this.pendingReceivers.get(agentId);
    if (pendingReceiver) {
      pendingReceiver.reject(new Error('Receive operation cancelled'));
      this.pendingReceivers.delete(agentId);
    }
  }

  /**
   * Get and remove all current messages from the queue immediately (synchronous).
   * Does not wait for future messages. Returns empty array if queue is empty.
   * @param agentId The agent ID
   * @returns Array of queued messages (may be empty)
   */
  getMessages(agentId: string): QueuedMessage[] {
    const queue = this.messageQueues.get(agentId);
    if (!queue || queue.length === 0) {
      return [];
    }
    
    const messages = [...queue];
    this.messageQueues.set(agentId, []); // Clear queue
    return messages;
  }

  /**
   * Get current queue length for an agent
   */
  getQueueLength(agentId: string): number {
    return this.messageQueues.get(agentId)?.length || 0;
  }

  /**
   * Get count of messages from a specific sender in an agent's queue
   */
  getQueueLengthFromSender(agentId: string, senderId: string): number {
    const queue = this.messageQueues.get(agentId);
    if (!queue) return 0;
    return queue.filter(msg => msg.senderId === senderId).length;
  }

  /**
   * Clear an agent's message queue
   */
  clearQueue(agentId: string) {
    this.messageQueues.delete(agentId);
    this.cancelWaitForMessages(agentId);
  }

  /**
   * Check if an agent has a pending receive operation
   */
  hasPendingReceiver(agentId: string): boolean {
    return this.pendingReceivers.has(agentId);
  }
}

// Singleton instance
export const messageBus = new MessageBus();

