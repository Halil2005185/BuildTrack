type EmptyStateProps = {
  onNewProject?: () => void;
};

export default function EmptyState({ onNewProject }: EmptyStateProps) {
  return (
    <div className="w-full max-w-160 rounded-md border border-picto bg-surface p-6 sm:p-8">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted">
        Getting started
      </p>
      <h2 className="mb-4 text-2xl font-bold tracking-tight text-primary">
        No projects yet
      </h2>
      <p className="mb-4 text-sm leading-6 text-muted">
        Statistics for all your projects will appear here once you add them.
      </p>
      <ol className="mb-5 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
        <li>Create a project with its name, location and dates.</li>
        <li>
          On{" "}
          <strong className="text-primary">
            Cost &amp; quantity estimation
          </strong>
          , add each item with its name and cost. The budget is calculated for
          you.
        </li>
        <li>
          On <strong className="text-primary">Project management</strong>,
          record progress and money spent for each stage.
        </li>
      </ol>
      <button
        type="button"
        onClick={onNewProject}
        className="cursor-pointer rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand/90"
      >
        New project
      </button>
    </div>
  );
}
