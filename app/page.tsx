'use client';

import { useState, useEffect } from 'react';
import { AgentConfig } from '@/lib/types';
import { useAgentStore } from '@/stores/agent-store';
import { AgentPanel } from '@/components/agent-panel';
import { AgentConfigDialog } from '@/components/agent-config-dialog';
import { ProviderSettingsDialog } from '@/components/provider-settings-dialog';
import { CommunicationPanel } from '@/components/communication-panel';
import { ModeToggle } from '@/components/mode-toggle';
import { Button } from '@/components/ui/button';
import { AlarmClock, Plus, KeyRound, MessageSquare, User } from 'lucide-react';

export default function Home() {
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [configDialogOpen, setConfigDialogOpen] = useState(false);
  const [providerDialogOpen, setProviderDialogOpen] = useState(false);
  const [communicationPanelOpen, setCommunicationPanelOpen] = useState(false);
  
  // Get state and actions from Zustand store
  const agents = useAgentStore((state) => state.agents);
  const mounted = useAgentStore((state) => state.mounted);
  const autoWakeupEnabled = useAgentStore((state) => state.autoWakeupEnabled);
  const setMounted = useAgentStore((state) => state.setMounted);
  const setAutoWakeupEnabled = useAgentStore((state) => state.setAutoWakeupEnabled);
  const initializeDefaultAgent = useAgentStore((state) => state.initializeDefaultAgent);
  const addAgent = useAgentStore((state) => state.addAgent);
  const addUserAgent = useAgentStore((state) => state.addUserAgent);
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
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">Agent Group Chat</h1>
            <ModeToggle />
          </div>
          <div className="flex gap-2 items-center">
            <Button onClick={() => setProviderDialogOpen(true)} variant="outline">
              <KeyRound className="h-4 w-4" /> Providers
            </Button>
            <Button onClick={addUserAgent} variant="outline">
              <User className="h-4 w-4" /> Add User
            </Button>
            <Button onClick={addAgent} variant="outline">
              <Plus className="h-4 w-4" /> Add Agent
            </Button>
            <Button 
              onClick={() => setAutoWakeupEnabled(!autoWakeupEnabled)} 
              variant={autoWakeupEnabled ? "default" : "outline"}
              title={autoWakeupEnabled ? "Auto-wakeup enabled" : "Auto-wakeup disabled"}
            >
              <AlarmClock className="h-4 w-4" />
              {autoWakeupEnabled ? 'Auto-Wakeup: ON' : 'Auto-Wakeup: OFF'}
            </Button>
            <Button 
              onClick={() => setCommunicationPanelOpen(!communicationPanelOpen)} 
              variant={communicationPanelOpen ? "default" : "outline"}
              title={communicationPanelOpen ? "Hide communications" : "Show communications"}
            >
              <MessageSquare className="h-4 w-4" />
              {communicationPanelOpen ? 'Comms: ON' : 'Comms: OFF'}
            </Button>
            <Button onClick={resetAllAgents} variant="destructive">
              Reset All
            </Button>
          </div>
        </div>
      </header>

      {/* Agent Panels */}
      <main className={`flex-1 overflow-hidden transition-all duration-300 ${communicationPanelOpen ? 'pr-96' : ''}`}>
        <div className="flex h-full overflow-x-auto gap-px bg-background">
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

      {/* Communication Panel */}
      <CommunicationPanel
        isOpen={communicationPanelOpen}
        onToggle={() => setCommunicationPanelOpen(!communicationPanelOpen)}
      />

      {/* Config Dialog */}
      <AgentConfigDialog
        open={configDialogOpen}
        onOpenChange={setConfigDialogOpen}
        agent={selectedAgent}
        onSave={saveAgentConfig}
      />
      <ProviderSettingsDialog
        open={providerDialogOpen}
        onOpenChange={setProviderDialogOpen}
      />
    </div>
  );
}
