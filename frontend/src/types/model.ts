// The 3D model of a building, made by the server from its IFC file.

/** What an element belongs to. Follows the stages, so the 3D page can show progress. */
export type ModelPart =
  | 'structure' | 'floor' | 'walls' | 'frames' | 'facades' | 'ceilings' | 'water' | 'electrical'
  | 'interior' | 'site' | 'surroundings';

export interface ModelSummary {
  floors: number;      // floors found in the file, ground included
  basements: number;
  elements: number;
  triangles: number;
  counts: Partial<Record<ModelPart, number>>;
  /** Where the building stands in its file (metres), when the file has several buildings. */
  place?: [number, number, number];
  /** The same for all buildings added from one file. */
  siteId?: string;
}

export interface BuildingModel {
  building_id: string;
  file_name: string;
  summary: ModelSummary;
  created_at: string;
}

/** A realistic design (GLB file) of a building. */
export interface BuildingDesign {
  building_id: string;
  file_name: string;
  size: number;   // bytes
  created_at: string;
}
