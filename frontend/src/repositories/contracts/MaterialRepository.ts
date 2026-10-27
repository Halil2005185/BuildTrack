import type { Material } from '../../types/material';

export interface MaterialRepository {
  listMaterials(): Promise<Material[]>;
}
