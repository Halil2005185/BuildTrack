import { createContext } from 'react';
import type { ApplicationSnapshot } from '../types/application';
import type { ConstructionService } from '../services/ConstructionService';

export interface ConstructionContextValue {
  snapshot: ApplicationSnapshot;
  service: ConstructionService;
}

export const ConstructionContext = createContext<ConstructionContextValue | null>(null);
