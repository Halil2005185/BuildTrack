import type { LegacyStage as Stage } from '../../types/legacy';

export interface StageDefinition {
  name: string;
  nameAr: string;
  startOffsetMonths: number;
  durationMonths: number;
  startOffsetDays?: number;
  finishOffsetDays?: number;
}

export const stageDefinitions: StageDefinition[] = [
  { name: 'Carpentry (formwork)', nameAr: 'النجارة', startOffsetMonths: 1, durationMonths: 20, startOffsetDays: 3, finishOffsetDays: -1 },
  { name: 'Steel fixing (rebar)', nameAr: 'الحدادين', startOffsetMonths: 1, durationMonths: 20, startOffsetDays: 15, finishOffsetDays: 9 },
  { name: 'Concrete', nameAr: 'الباطون', startOffsetMonths: 2, durationMonths: 22, startOffsetDays: 8 },
  { name: 'Walls (blockwork)', nameAr: 'الجدران', startOffsetMonths: 12, durationMonths: 17 },
  { name: 'Frames (doors & windows)', nameAr: 'البرواز', startOffsetMonths: 20, durationMonths: 11 },
  { name: 'Electrical', nameAr: 'الكهرباء', startOffsetMonths: 14, durationMonths: 16 },
  { name: 'Water & plumbing', nameAr: 'الماء', startOffsetMonths: 14, durationMonths: 16 },
  { name: 'Gypsum or plaster', nameAr: 'جبس أو ورقة', startOffsetMonths: 24, durationMonths: 9 },
  { name: 'Flooring', nameAr: 'الأرضيات', startOffsetMonths: 28, durationMonths: 8 },
  { name: 'Ceilings', nameAr: 'الأسقف', startOffsetMonths: 29, durationMonths: 8 },
  { name: 'Facades', nameAr: 'الواجهات', startOffsetMonths: 26, durationMonths: 12, finishOffsetDays: 9 },
];

export function createStagesForProject(
  projectId: string,
  projectStartDate: string,
  idPrefix = projectId,
): Stage[] {
  const start = new Date(`${projectStartDate}T00:00:00`);

  return stageDefinitions.map((definition, index) => {
    const stageStart = new Date(start);
    stageStart.setMonth(stageStart.getMonth() + definition.startOffsetMonths);
    stageStart.setDate(stageStart.getDate() + (definition.startOffsetDays ?? 0));
    const stageFinish = new Date(stageStart);
    stageFinish.setMonth(stageFinish.getMonth() + definition.durationMonths);
    stageFinish.setDate(stageFinish.getDate() + (definition.finishOffsetDays ?? 0));

    return {
      id: `${idPrefix}-stage-${index + 1}`,
      projectId,
      order: index + 1,
      name: definition.name,
      nameAr: definition.nameAr,
      startDate: toDateInput(stageStart),
      finishDate: toDateInput(stageFinish),
      completedFloors: [],
      spent: 0,
    };
  });
}

function toDateInput(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
