import { language, t } from '../i18n';
import type { Project } from '../types/project';
import { siteSize } from './floors';
import { formatDate } from './format';

/** The line under the name of a project: place, client, size and planned dates. */
export function projectLine(project: Project): string {
  const arrow = language === 'ar' ? '←' : '→';
  return [
    project.location || '—',
    t('Client: {0}', project.client || '—'),
    siteSize(project),
    `${formatDate(project.start_date)} ${arrow} ${formatDate(project.end_date)}`,
  ].join(' · ');
}
