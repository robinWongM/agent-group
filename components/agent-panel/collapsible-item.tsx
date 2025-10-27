'use client';

import { useState, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

interface CollapsibleItemProps {
  summary: ReactNode | ((isExpanded: boolean) => ReactNode);
  children: ReactNode;
  defaultExpanded?: boolean;
}

export function CollapsibleItem({ summary, children, defaultExpanded = false }: CollapsibleItemProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [isHovering, setIsHovering] = useState(false);

  return (
    <div>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        className="w-full flex items-center gap-1 text-left transition-colors cursor-pointer"
      >
        {typeof summary === 'function' ? summary(isExpanded) : summary}
        {(isHovering || isExpanded) && (
          <ChevronRight 
            className={`w-3 h-3 text-muted-foreground transition-transform shrink-0 ${isExpanded ? 'rotate-90' : ''}`}
          />
        )}
      </button>
      {isExpanded && children}
    </div>
  );
}

