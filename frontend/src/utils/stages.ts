import { known, language, t } from '../i18n';
import type { Stage } from '../types/stage';

/** Its Arabic name when the app is in Arabic. The standard stages are translated, the own ones stay as written. */
export const stageName = (stage: Pick<Stage, 'nameEn' | 'nameAr'>) => (language === 'ar' && stage.nameAr) || known(stage.nameEn);

/** "Tower A · Concrete", or "Site · Fence" */
export const stageFullName = (stage: Stage) => `${stage.building_name ?? t('Site')} · ${stageName(stage)}`;
