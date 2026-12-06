import { Button } from '../../components/ui/Button';
import { Panel } from '../../components/ui/Panel';

// onCreate is omitted for read-only (OWNER) accounts.
export function NoProjectState({ onCreate }: { onCreate?: () => void }) {
  if (!onCreate) {
    return (
      <Panel className="max-w-2xl p-6 max-sm:p-4.5">
        <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">GETTING STARTED</div>
        <h2 className="mt-2.5 mb-2 text-2xl">No projects yet</h2>
        <p className="text-muted">Projects appear here once your company adds you as the owner of a project.</p>
      </Panel>
    );
  }
  return (
    <Panel className="max-w-2xl p-6 max-sm:p-4.5">
      <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">GETTING STARTED</div>
      <h2 className="mt-2.5 mb-2 text-2xl">No projects yet</h2>
      <p className="text-muted">Create your first project. Each project keeps its own stages, costs, estimation and reports.</p>
      <ol className="mt-4.5 mb-5 flex list-decimal flex-col gap-2 pl-5.5 text-sm leading-normal text-muted [&_strong]:text-primary">
        <li>Create a project with its name, location and dates.</li>
        <li>On <strong>Cost & quantity estimation</strong>, add each item with its name and cost. The budget is calculated for you.</li>
        <li>On <strong>Project management</strong>, record progress and money spent for each stage.</li>
      </ol>
      <Button variant="primary" onClick={onCreate}>Create project</Button>
    </Panel>
  );
}
