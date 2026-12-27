import { t } from '../../../i18n';
import type { ModelPart, ModelSummary } from '../../../types/model';

export interface ModelLevel {
  name: string;
  /** Height above the ground floor, in metres. */
  y: number;
  /** Floor level like in the stages (-1 = B1, 0 = Ground, ...); null for roofs and foundations. */
  floor: number | null;
  roof: boolean;
}

export interface ModelMeshData {
  level: number;          // index in levels; -1 for the site and the neighbours
  part: ModelPart;
  glass: boolean;
  position: Float32Array;
  color: Uint8Array;
  element: Uint32Array;   // for each corner: index in elements
  index: Uint32Array;
}

export interface ModelData {
  levels: ModelLevel[];
  meshes: ModelMeshData[];
  /** [IFC type, name] */
  elements: [string, string][];
  summary: ModelSummary;
}

type Slice = [number, number];
interface FileHeader extends Omit<ModelData, 'meshes'> {
  version: number;
  scale: number;
  meshes: { level: number; part: ModelPart; glass: boolean; position: Slice; color: Slice; element: Slice; index: Slice }[];
}

// Reads the file made by the server (backend/src/ifc/convertIfc.ts):
// [header length][header: JSON][numbers]
export function parseModel(file: ArrayBuffer): ModelData {
  const headerLength = new DataView(file).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, headerLength))) as FileHeader;
  if (header.version !== 1) throw new Error(t('This 3D model was made by another version. Upload the IFC file again.'));
  const start = 4 + headerLength;

  return {
    levels: header.levels,
    elements: header.elements,
    summary: header.summary,
    meshes: header.meshes.map((mesh) => ({
      level: mesh.level,
      part: mesh.part,
      glass: mesh.glass,
      position: Float32Array.from(new Int16Array(file, start + mesh.position[0], mesh.position[1]), (n) => n * header.scale),
      color: new Uint8Array(file, start + mesh.color[0], mesh.color[1]),
      element: new Uint32Array(file, start + mesh.element[0], mesh.element[1]),
      index: new Uint32Array(file, start + mesh.index[0], mesh.index[1]),
    })),
  };
}
