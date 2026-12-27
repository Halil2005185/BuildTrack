import { t } from '../../i18n';
import type { ProjectCard } from '../../types/dashboard';

export const healthLabels: Record<ProjectCard['status'], { label: string; classes: string }> = {
  HEALTHY: { label: t('Healthy'), classes: 'bg-success-light text-success' },
  WATCH: { label: t('At risk'), classes: 'bg-warning-light text-warning' },
  NEEDS_ATTENTION: { label: t('Needs attention'), classes: 'bg-danger-light text-danger' },
};
