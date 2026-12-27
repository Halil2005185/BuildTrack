import { t } from '../../i18n';
import { Rich } from '../../i18n/rich';
import { Button } from '../../components/ui/Button';
import { Panel } from '../../components/ui/Panel';

// onCreate is omitted for read-only (OWNER) accounts.
export function NoProjectState({ onCreate }: { onCreate?: () => void }) {
  if (!onCreate) {
    return (
      <Panel className="max-w-2xl p-6 max-sm:p-4.5">
        <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('GETTING STARTED')}</div>
        <h2 className="mt-2.5 mb-2 text-2xl">{t('No projects yet')}</h2>
        <p className="text-muted">{t('Projects appear here once your company adds you as the owner of a project.')}</p>
      </Panel>
    );
  }
  return (
    <Panel className="max-w-2xl p-6 max-sm:p-4.5">
      <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">{t('GETTING STARTED')}</div>
      <h2 className="mt-2.5 mb-2 text-2xl">{t('No projects yet')}</h2>
      <p className="text-muted">{t('Create your first project. Each project keeps its own stages, costs, estimation and reports.')}</p>
      <ol className="mt-4.5 mb-5 flex list-decimal flex-col gap-2 ps-5.5 text-sm leading-normal text-muted [&_strong]:text-primary">
        <li>{t('Create a project with its name, location and dates.')}</li>
        <li><Rich text="On {0}, add each item with its name and cost. The budget is calculated for you." values={[<strong>{t('Cost & quantity estimation')}</strong>]} /></li>
        <li><Rich text="On {0}, record progress and money spent for each stage." values={[<strong>{t('Project management')}</strong>]} /></li>
      </ol>
      <Button variant="primary" onClick={onCreate}>{t('Create project')}</Button>
    </Panel>
  );
}
