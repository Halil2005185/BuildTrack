export interface Building {
    id: string;
    name: string;
    floors: number;      // above ground, ground included (Ground, 1, 2, ...)
    basements: number;   // under ground (B1, B2, ...)
}
