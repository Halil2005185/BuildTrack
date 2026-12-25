// The 3D model of a building, made from its IFC file.

// What an element belongs to. The names follow the stages, so the 3D page can show progress.
export type ModelPart =
    | "structure" | "floor" | "walls" | "frames" | "facades" | "ceilings" | "water" | "electrical"
    | "interior" | "site" | "surroundings";

export interface ModelSummary {
    floors: number;       // floors found in the file, ground included
    basements: number;
    elements: number;
    triangles: number;
    counts: Partial<Record<ModelPart, number>>;
    /** Where the building stands in its file (metres), when the file has several buildings. */
    place?: [number, number, number];
    /** The same for all buildings added from one file. */
    siteId?: string;
}

/** [start byte, how many numbers] inside the model file. */
export type Slice = [number, number];

export interface ModelMesh {
    level: number;        // -1 for the site and the neighbours
    part: ModelPart;
    glass: boolean;
    position: Slice;
    color: Slice;
    element: Slice;
    index: Slice;
}

export interface ConvertedModel {
    name: string;         // the building's name in the file, or ""
    data: Buffer;
    summary: ModelSummary;
}

export interface BuildingModelRow {
    building_id: string;
    file_name: string;
    summary: ModelSummary;
    created_at: Date;
}
