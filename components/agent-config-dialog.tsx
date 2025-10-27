'use client';

import { Agent, AgentConfig } from '@/lib/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAgentConfigForm } from './agent-config-dialog/use-agent-config-form';
import { ModelSelectionSection } from './agent-config-dialog/model-selection-section';
import { SubAgentStrategySection } from './agent-config-dialog/sub-agent-strategy-section';

interface AgentConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agent: Agent | null;
  onSave: (agentId: string, config: AgentConfig) => void;
}

export function AgentConfigDialog({ open, onOpenChange, agent, onSave }: AgentConfigDialogProps) {
  const form = useAgentConfigForm(agent);

  const handleSave = () => {
    if (!agent) return;
    onSave(agent.id, form.buildConfig());
    onOpenChange(false);
  };

  if (!agent) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Configure Agent</DialogTitle>
          <DialogDescription>
            Customize the agent&apos;s behavior and connection settings.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-5 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Agent Name</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => form.setName(e.target.value)}
              placeholder="My Agent"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="systemPrompt">System Prompt</Label>
            <Textarea
              id="systemPrompt"
              value={form.systemPrompt}
              onChange={(e) => form.setSystemPrompt(e.target.value)}
              placeholder="You are a helpful assistant."
              rows={4}
            />
          </div>

          <ModelSelectionSection
            providers={form.providers}
            providerId={form.providerId}
            modelId={form.modelId}
            onModelSelectionChange={form.setModelSelection}
          />

          <SubAgentStrategySection
            strategy={form.subAgentStrategy}
            onStrategyChange={form.setSubAgentStrategy}
            allModelOptions={form.allModelOptions}
            subAgentPoolSelections={form.subAgentPoolSelections}
            onToggleRandomSelection={form.toggleRandomSelection}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save Changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
