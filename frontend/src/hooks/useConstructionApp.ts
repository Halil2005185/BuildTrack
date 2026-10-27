import { useContext } from 'react';
import { ConstructionContext } from '../app/constructionContext';

export function useConstructionApp() {
  const context = useContext(ConstructionContext);
  if (!context) throw new Error('useConstructionApp must be used within AppDataProvider.');
  return context;
}
