import { Agent } from './types';

const STORAGE_KEY = 'agent-group-agents';

export const loadAgents = (): Agent[] => {
  if (typeof window === 'undefined') return [];
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error('Failed to load agents from storage:', error);
    return [];
  }
};

export const saveAgents = (agents: Agent[]): void => {
  if (typeof window === 'undefined') return;
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
  } catch (error) {
    console.error('Failed to save agents to storage:', error);
  }
};

export const clearAgents = (): void => {
  if (typeof window === 'undefined') return;
  
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear agents from storage:', error);
  }
};

