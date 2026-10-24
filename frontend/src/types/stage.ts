export type StageStatus = 'not-started' | 'in-progress' | 'complete' | 'delayed';

export interface Stage {
  id: string;
  projectId: string;
  order: number;
  name: string;
  nameAr: string;
  startDate: string;
  finishDate: string;
  completedFloors: number[];
  spent: number;
}

export type StageUpdate = Partial<Pick<Stage, 'startDate' | 'finishDate' | 'spent'>>;
