'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAgentStore } from '@/stores/agent-store';
import { MessageSquare, X, Filter, Trash2 } from 'lucide-react';
import { AgentCommunicationBlock } from './communication-panel/agent-communication-block';
import type { AgentCommunication } from '@/lib/types';

interface CommunicationPanelProps {
  isOpen: boolean;
  onToggle: () => void;
}

export function CommunicationPanel({ isOpen, onToggle }: CommunicationPanelProps) {
  const [filter, setFilter] = useState<'all' | 'approved'>('approved');
  const communications = useAgentStore((state) => state.communications || []);
  const agents = useAgentStore((state) => state.agents);
  const clearCommunications = useAgentStore((state) => state.clearCommunications);

  // Filter communications - only show approved sub-agent to sub-agent messages
  const filteredCommunications = communications.filter(comm => {
    if (filter === 'approved') {
      // Show all sent messages and approved sub-agent messages
      return comm.status === 'sent' || comm.status === 'approved';
    }
    return true;
  });

  // Sort by timestamp (oldest first) so history reads top-to-bottom
  const sortedCommunications = [...filteredCommunications].sort((a, b) => a.timestamp - b.timestamp);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed right-0 top-16 bottom-0 w-96 bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 z-20 flex flex-col shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          <h2 className="font-semibold">Communications</h2>
          <Badge variant="secondary" className="text-xs">
            {sortedCommunications.length}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {communications.length > 0 && (
            <Button
              onClick={() => {
                if (confirm('Clear all communications history?')) {
                  clearCommunications();
                }
              }}
              variant="outline"
              size="sm"
              title="Clear all communications history"
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </Button>
          )}
          <Button
            onClick={onToggle}
            variant="ghost"
            size="sm"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Communications List - with proper scrolling */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {sortedCommunications.length === 0 ? (
          <div className="text-center text-zinc-500 dark:text-zinc-400 py-8">
            <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No communications yet</p>
          </div>
        ) : (
          sortedCommunications.map((comm, index) => {
            const agent = agents.find(a => a.id === comm.senderId);
            return (
              <div key={`${comm.id}-${index}`}>
                {/* Agent Name */}
                <div className="font-medium text-sm text-zinc-700 dark:text-zinc-300 mb-2">
                  {agent?.name || 'Unknown Agent'}
                </div>
                
                {/* Message Block - identical to the one in agent messages */}
                <AgentCommunicationBlock
                  communication={comm}
                  senderName={agent?.name || 'Unknown Agent'}
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
