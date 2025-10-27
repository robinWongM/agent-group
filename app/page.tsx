'use client';

import { useState, useEffect } from 'react';
import { AgentConfig } from '@/lib/types';
import { useAgentStore } from '@/stores/agent-store';
import { AgentPanel } from '@/components/agent-panel';
import { AgentConfigDialog } from '@/components/agent-config-dialog';
import { Button } from '@/components/ui/button';

export default function Home() {
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [configDialogOpen, setConfigDialogOpen] = useState(false);
  
  // Get state and actions from Zustand store
  const agents = useAgentStore((state) => state.agents);
  const mounted = useAgentStore((state) => state.mounted);
  const setMounted = useAgentStore((state) => state.setMounted);
  const initializeDefaultAgent = useAgentStore((state) => state.initializeDefaultAgent);
  const addAgent = useAgentStore((state) => state.addAgent);
  const deleteAgent = useAgentStore((state) => state.deleteAgent);
  const updateAgentConfig = useAgentStore((state) => state.updateAgentConfig);
  const clearAgentContext = useAgentStore((state) => state.clearAgentContext);
  const resetAllAgents = useAgentStore((state) => state.resetAllAgents);
  const getAgentById = useAgentStore((state) => state.getAgentById);

  const selectedAgent = selectedAgentId ? getAgentById(selectedAgentId) || null : null;

  // Handle mounting and initialize with one agent if empty
  useEffect(() => {
    setMounted(true);
    initializeDefaultAgent();
  }, [setMounted, initializeDefaultAgent]);

  const openConfigDialog = (agentId: string) => {
    setSelectedAgentId(agentId);
    setConfigDialogOpen(true);
  };

  const saveAgentConfig = (agentId: string, config: AgentConfig) => {
    updateAgentConfig(agentId, config);
  };

  // Prevent hydration mismatch by only rendering after mount
  if (!mounted) {
    return null;
  }

  return (
    <div className="flex flex-col h-screen bg-zinc-50 dark:bg-zinc-950">
      {/* Header */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="flex items-center justify-between p-4">
          <h1 className="text-2xl font-bold">Agent Group Chat</h1>
          <div className="flex gap-2">
            <Button onClick={addAgent}>+ Add Agent</Button>
            <Button onClick={resetAllAgents} variant="destructive">
              Reset All
            </Button>
          </div>
        </div>
      </header>

      {/* Agent Panels */}
      <main className="flex-1 overflow-hidden">
        <div className="flex h-full gap-4 p-4 overflow-x-auto">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="shrink-0 w-96 h-full"
            >
                  <AgentPanel
                    agent={agent}
                    onDelete={deleteAgent}
                    onConfigClick={openConfigDialog}
                    onClearContext={clearAgentContext}
                  />
            </div>
          ))}
        </div>
      </main>

      {/* Config Dialog */}
      <AgentConfigDialog
        open={configDialogOpen}
        onOpenChange={setConfigDialogOpen}
        agent={selectedAgent}
        onSave={saveAgentConfig}
      />
    </div>
  );
}
