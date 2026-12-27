import { locale, t } from '../../i18n';
import { ScanButton } from '../attendance/ScanButton';
import { useLayout } from '../../app/layoutContext';
import { Button } from '../../components/ui/Button';
import { PageIntro } from '../../components/ui/PageIntro';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useProjects } from '../../hooks/useProjects';
import { useAuthStore } from '../../store/authStore';
import { siteSize } from '../../utils/floors';

// All projects for an employee: no money and no progress, only the way to the reports and their attendance.
export function ReportsProjects() {
  const { goTo } = useLayout();
  const companyName = useAuthStore((state) => state.user?.company_name);
  const projects = useProjects();

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow={companyName ? companyName.toLocaleUpperCase(locale) : t('PROJECTS')} title={t('All projects')} subtitle={t('Open a project to read its reports, open its plans or see your attendance.')} action={<ScanButton />} />
      {projects.isPending ? (
        <LoadingState label={t('Loading projects…')} />
      ) : projects.isError ? (
        <ErrorState error={projects.error} onRetry={() => void projects.refetch()} />
      ) : projects.data.length === 0 ? (
        <Panel><p className="m-0 text-sm text-muted">{t('You are not on a project yet. Ask your engineer or company admin to add you.')}</p></Panel>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4 max-sm:grid-cols-1">
          {projects.data.map((project) => (
            <article key={project.id} className="min-w-0 rounded-md border border-line bg-surface p-4">
              <h3 className="m-0 text-base font-bold">{project.name}</h3>
              <p className="mt-1 mb-4 text-xs text-muted">{project.location || '—'} · {siteSize(project)}</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => goTo('reports', project.id)}>{t('Reports')}</Button>
                <Button size="sm" onClick={() => goTo('plans', project.id)}>{t('Plans')}</Button>
                <Button size="sm" onClick={() => goTo('attendance', project.id)}>{t('My attendance')}</Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
