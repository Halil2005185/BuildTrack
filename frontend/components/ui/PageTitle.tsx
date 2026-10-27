type PageHeaderProps = {
  label: string;
  title: string;
  description?: string;
};

export default function PageHeader({
  label,
  title,
  description,
}: PageHeaderProps) {
  return (
    <div className="mb-6">
      <p className="mb-3 text-base font-semibold uppercase tracking-wide text-muted">
        {label}
      </p>
      <h1 className="text-lg font-bold tracking-tight text-primary sm:text-3xl">
        {title}
      </h1>
      {description && <p className="mt-2 text-sm text-muted">{description}</p>}
    </div>
  );
}
