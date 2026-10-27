import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { InMemoryConstructionRepository } from '../repositories/mock/InMemoryConstructionRepository';
import { ConstructionService } from '../services/ConstructionService';
import { ConstructionContext } from './constructionContext';

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [service] = useState(() => new ConstructionService(new InMemoryConstructionRepository()));
  const snapshot = useSyncExternalStore(service.subscribe, service.getSnapshot, service.getSnapshot);
  const value = useMemo(() => ({ snapshot, service }), [snapshot, service]);

  return <ConstructionContext.Provider value={value}>{children}</ConstructionContext.Provider>;
}
