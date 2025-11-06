// Message queue entry
interface QueuedMessage {
  senderId: string;
  senderName: string;
  message: string;
  timestamp: number;
  recipientNames: string[]; // List of all recipients (like CC in email)
}

interface TargetAgentInfo {
  id: string;
  name: string;
}

interface PendingMessageRecipient {
  id: string;
  name: string;
}

// Pending message awaiting approval from main agent
export interface PendingMessage {
  id: string; // Unique ID for approval tracking
  senderId: string;
  senderName: string;
  recipients: PendingMessageRecipient[];
  message: string;
  timestamp: number;
  status: 'pending' | 'approved' | 'rejected';
}

// Pending receiver (waiting for messages)
interface PendingReceiver {
  resolve: (messages: QueuedMessage[]) => void;
  reject: (error: Error) => void;
}

class MessageBus {
  private messageQueues = new Map<string, QueuedMessage[]>();
  private pendingReceivers = new Map<string, PendingReceiver>();
  private pendingMessages = new Map<string, PendingMessage>(); // messageId -> message
  private mainAgentId?: string;
  private onMessageApproved?: (messageId: string) => void;
  private onMessageRejected?: (messageId: string) => void;
  private onMessageQueued?: (targetAgentId: string, message: QueuedMessage) => void;
  
  private generateMessageId() {
    return `msg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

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

    // Notify listeners that a message has been queued
    if (this.onMessageQueued) {
      try {
        this.onMessageQueued(targetAgentId, queuedMessage);
      } catch (err) {
        // Swallow callback errors to avoid breaking message flow
        console.error('[MessageBus] onMessageQueued callback error:', err);
      }
    }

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

  /**
   * Set the main agent ID for approval system
   */
  setMainAgentId(agentId: string) {
    this.mainAgentId = agentId;
  }

  /**
   * Get the main agent ID
   */
  getMainAgentId(): string | undefined {
    return this.mainAgentId;
  }

  /**
   * Submit a message for approval (used by sub-agents)
   */
  submitMessageForApproval(
    senderId: string,
    senderName: string,
    targetAgentId: string,
    targetAgentName: string,
    message: string
  ): string {
    const pendingMessage = this.submitMessagesForApproval(
      senderId,
      senderName,
      [{ id: targetAgentId, name: targetAgentName }],
      message
    );

    if (!pendingMessage || pendingMessage.recipients.length === 0) {
      throw new Error('Failed to submit message for approval');
    }

    return pendingMessage.id;
  }

  /**
   * Submit a message destined for multiple targets for approval (used when a message has multiple recipients)
   */
  submitMessagesForApproval(
    senderId: string,
    senderName: string,
    targets: TargetAgentInfo[],
    message: string
  ): PendingMessage | null {
    if (targets.length === 0) {
      return null;
    }

    const timestamp = Date.now();
    const id = this.generateMessageId();

    const recipients: PendingMessageRecipient[] = targets.map((target) => ({
      id: target.id,
      name: target.name,
    }));

    const pendingMessage: PendingMessage = {
      id,
      senderId,
      senderName,
      recipients,
      message,
      timestamp,
      status: 'pending',
    };

    this.pendingMessages.set(id, pendingMessage);

    if (this.mainAgentId) {
      const recipientLines = recipients
        .map(
          (recipient) =>
            `  - ${recipient.name} (${recipient.id})`
        )
        .join('\n');
      const approvalMessage = `MESSAGE FOR APPROVAL:
ID: ${pendingMessage.id}
From: ${senderName} (${senderId})
Recipients:
${recipientLines}
Content: "${message}"
Timestamp: ${new Date(timestamp).toLocaleString()}

Use approve_message tool to approve or reject this message.`;

      this.sendMessage(this.mainAgentId, senderId, senderName, approvalMessage, ['Main Agent']);
    }

    return pendingMessage;
  }

  /**
   * Get all pending messages for approval (main agent only)
   */
  getPendingMessages(): PendingMessage[] {
    return Array.from(this.pendingMessages.values()).filter(msg => msg.status === 'pending');
  }

  /**
   * Approve a pending message
   */
  approveMessage(messageId: string): boolean {
    const pendingMessage = this.pendingMessages.get(messageId);
    if (!pendingMessage || pendingMessage.status !== 'pending') {
      return false;
    }

    // Update status
    pendingMessage.status = 'approved';
    
    // Actually send the message to the target agent
    pendingMessage.recipients.forEach((recipient) => {
      this.sendMessage(
        recipient.id,
        pendingMessage.senderId,
        pendingMessage.senderName,
        pendingMessage.message,
        pendingMessage.recipients.map((rec) => rec.name)
      );
    });

    // Notify sender about approval
    if (this.mainAgentId) {
      const recipientNames = pendingMessage.recipients.map((recipient) => recipient.name).join(', ');
      const approvalNotification = `APPROVED: Your message to ${recipientNames} has been approved and sent (ID: ${messageId})`;
      this.sendMessage(pendingMessage.senderId, this.mainAgentId, 'Main Agent', approvalNotification, [pendingMessage.senderName]);
    }

    // Call approval callback
    if (this.onMessageApproved) {
      this.onMessageApproved(messageId);
    }

    // Remove from pending (after callbacks run so listeners can read details)
    this.pendingMessages.delete(messageId);

    return true;
  }

  /**
   * Reject a pending message
   */
  rejectMessage(messageId: string, reason?: string): boolean {
    const pendingMessage = this.pendingMessages.get(messageId);
    if (!pendingMessage || pendingMessage.status !== 'pending') {
      return false;
    }

    // Update status
    pendingMessage.status = 'rejected';
    
    // Notify sender about rejection
    if (this.mainAgentId) {
      const recipientNames = pendingMessage.recipients.map((recipient) => recipient.name).join(', ');
      const rejectionNotification = `REJECTED: Your message to ${recipientNames} was rejected${reason ? ` - Reason: ${reason}` : ''} (ID: ${messageId})`;
      this.sendMessage(pendingMessage.senderId, this.mainAgentId, 'Main Agent', rejectionNotification, [pendingMessage.senderName]);
    }

    // Call rejection callback
    if (this.onMessageRejected) {
      this.onMessageRejected(messageId);
    }

    // Remove from pending (after callbacks run so listeners can read details)
    this.pendingMessages.delete(messageId);

    return true;
  }

  /**
   * Get a specific pending message by ID
   */
  getPendingMessage(messageId: string): PendingMessage | undefined {
    return this.pendingMessages.get(messageId);
  }

  /**
   * Set callbacks for message approval/rejection
   */
  setApprovalCallbacks(
    onApproved?: (messageId: string) => void,
    onRejected?: (messageId: string) => void
  ) {
    this.onMessageApproved = onApproved;
    this.onMessageRejected = onRejected;
  }

  /**
   * Set callback when any message is queued to an agent.
   */
  setOnMessageQueued(callback?: (targetAgentId: string, message: QueuedMessage) => void) {
    this.onMessageQueued = callback;
  }

  /**
   * Restore a pending message that was persisted elsewhere (e.g., after reload)
   */
  restorePendingMessage(message: Omit<PendingMessage, 'status'> & { status?: PendingMessage['status'] }) {
    const existing = this.pendingMessages.get(message.id);
    if (existing && existing.status === 'pending') {
      return; // Already present
    }

    this.pendingMessages.set(message.id, {
      ...message,
      status: message.status ?? 'pending',
    });
  }
}

// Singleton instance
export const messageBus = new MessageBus();
