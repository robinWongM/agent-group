'use client';

import { Agent } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { CardHeader } from '@/components/ui/card';
import { Settings, Eraser, X } from 'lucide-react';

interface AgentHeaderProps {
  agent: Agent;
  onConfigClick: () => void;
  onClearContext: () => void;
  onDelete: () => void;
}

export function AgentHeader({
  agent,
  onConfigClick,
  onClearContext,
  onDelete,
}: AgentHeaderProps) {
  return (
    <CardHeader className="flex items-center justify-between p-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-lg">{agent.name}</h3>
          {agent.isMainAgent && (
            <span className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 px-2 py-1 rounded">
              Main
            </span>
          )}
        </div>
        {agent.modelId && (
          <span className="text-xs text-muted-foreground">
            {agent.modelId}
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="icon"
          onClick={onConfigClick}
          title="Configure agent"
        >
          <Settings className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={onClearContext}
          title="Clear conversation"
        >
          <Eraser className="h-4 w-4" />
        </Button>
        <Button
          variant="destructive"
          size="icon"
          onClick={onDelete}
          title="Delete agent"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </CardHeader>
  );
}

