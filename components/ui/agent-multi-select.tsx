'use client';

import { useState } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface Agent {
  id: string;
  name: string;
}

interface AgentMultiSelectProps {
  agents: Agent[];
  selectedIds: string[];
  onChange: (selectedIds: string[]) => void;
  className?: string;
}

export function AgentMultiSelect({ 
  agents, 
  selectedIds, 
  onChange, 
  className = ""
}: AgentMultiSelectProps) {
  const toggleAgent = (agentId: string) => {
    if (selectedIds.includes(agentId)) {
      onChange(selectedIds.filter(id => id !== agentId));
    } else {
      onChange([...selectedIds, agentId]);
    }
  };

  const selectAll = () => {
    onChange(agents.map(agent => agent.id));
  };

  const clearAll = () => {
    onChange([]);
  };

  const isAllSelected = agents.length > 0 && selectedIds.length === agents.length;
  const isPartiallySelected = selectedIds.length > 0 && selectedIds.length < agents.length;

  return (
    <div className={cn("w-full", className)}>
      {/* 第一行：标签和全选按钮 */}
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium whitespace-nowrap">Send to:</label>
        
        {/* 全选/全不选按钮 */}
        <Button
          variant="outline"
          size="sm"
          onClick={isAllSelected ? clearAll : selectAll}
          className="h-7 px-2"
          title={isAllSelected ? "Deselect all" : "Select all"}
        >
          {isAllSelected ? (
            <Square className="h-3 w-3" />
          ) : (
            <CheckSquare className="h-3 w-3" />
          )}
        </Button>
      </div>

      {/* 第二行：横向滚动的badge条 - 占据全部宽度 */}
      <div className="overflow-x-auto overflow-y-hidden">
        <div className="flex gap-1 pb-1 min-w-max">
          {agents.map((agent) => {
            const isSelected = selectedIds.includes(agent.id);
            return (
              <Badge
                key={agent.id}
                variant={isSelected ? "default" : "secondary"}
                className={cn(
                  "cursor-pointer transition-colors whitespace-nowrap",
                  isSelected 
                    ? "bg-primary text-primary-foreground hover:bg-primary/90" 
                    : "hover:bg-accent hover:text-accent-foreground"
                )}
                onClick={() => toggleAgent(agent.id)}
              >
                {agent.name}
              </Badge>
            );
          })}
        </div>
      </div>
    </div>
  );
}
