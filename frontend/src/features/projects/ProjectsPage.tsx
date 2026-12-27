import { locale, plural, t } from '../../i18n';
import { Plus } from 'lucide-react';
import { useLayout } from '../../app/layoutContext';
import { Button } from '../../components/ui/Button';
import { PageIntro } from '../../components/ui/PageIntro';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useAiBalance } from '../../hooks/useAi';
import { useIsCompanyAdmin, useIsEmployee } from '../../hooks/useCanEdit';
import { useDashboard } from '../../hooks/useDashboard';
import { useAuthStore } from '../../store/authStore';
import { AiNotice } from '../ai/AiNotice';
import { ArchivedProjects } from './ArchivedProjects';
import { NoProjectState } from './NoProjectState';
import { FilterSelect } from '../../components/list/FilterSelect';
import { Pager } from '../../components/list/Pager';
import { SearchField } from '../../components/list/SearchField';
import { usePageQuery } from '../../hooks/usePageQuery';
import { healthLabels } from './healthLabels';
import { ProjectCard } from './ProjectCard';
import { ReportsProjects } from './ReportsProjects';

// The first page after login: create a project, and all of the company's projects.
// Each project has its own stages, costs, estimation and reports; open one to work on it.
export function ProjectsPage() {
  return useIsEmployee() ? <ReportsProjects /> : <AllProjects />;
}

function AllProjects() {
  const { openCreateProject, goTo } = useLayout();
  const companyName = useAuthStore((state) => state.user?.company_name);
  const dashboard = useDashboard();
  const { query, change, filtered } = usePageQuery(['status']);
  const ai = useAiBalance(useIsCompanyAdmin());

  const createButton = openCreateProject && (
    <Button variant="primary" icon={<Plus size={16} aria-hidden />} onClick={openCreateProject}>{t('Create project')}</Button>
  );

  let content;
  if (dashboard.isPending) {
    content = <LoadingState label={t('Loading projects…')} />;
  } else if (dashboard.isError) {
    content = <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />;
  } else if (dashboard.data.projects.length === 0) {
    content = <NoProjectState onCreate={openCreateProject} />;
  } else {
    // All projects are already here for the menu of the projects, so they are searched without asking the server.
    const wanted = (query.search ?? '').toLocaleLowerCase(locale);
    const found = dashboard.data.projects.filter((project) => (!query.status || project.status === query.status)
      && [project.name, project.location, project.client].some((text) => text?.toLocaleLowerCase(locale).includes(wanted)));
    content = (
      <>
      {(filtered || dashboard.data.projects.length > 5) && (
        <div className="flex flex-wrap gap-2">
          <SearchField label={t('Search by name, place or client')} value={query.search} onSearch={(search) => change({ search })} className="sm:flex-[1_1_240px]" />
          <FilterSelect label={t('Status')} all={t('All projects')} value={query.status} onChange={(status) => change({ status })}
            options={(Object.keys(healthLabels) as (keyof typeof healthLabels)[]).map((id) => ({ id, name: healthLabels[id].label }))} />
        </div>
      )}
      {found.length === 0 && <p className="m-0 text-sm text-muted">{t('Nothing matches.')}</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4 max-sm:grid-cols-1">
        {found.slice((query.page - 1) * query.size, query.page * query.size).map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            onManage={() => goTo('management', project.id)}
            onEstimate={() => goTo('estimation', project.id)}
          />
        ))}
      </div>
      <Pager query={query} total={found.length} onChange={change} />
      </>
    );
  }

  const count = dashboard.data?.projects.length ?? 0;
  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow={companyName ? companyName.toLocaleUpperCase(locale) : t('PROJECTS')}
        title={t('All projects')}
        subtitle={dashboard.isSuccess && count > 0 ? `${plural(count, '1 project', '{0} projects')}. ${t('Open one to manage its stages, costs, estimation and reports.')}` : undefined}
        action={createButton}
      />
      <AiNotice balance={ai.data} />
      {content}
      {openCreateProject && <ArchivedProjects />}
    </div>
  );
}
