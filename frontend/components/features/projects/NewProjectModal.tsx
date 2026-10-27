import { useState, type SubmitEventHandler } from "react";

type ProjectData = {
  name: string;
  location: string;
  client: string;
  floors: number;
  startDate: string;
  plannedFinish: string;
};

type NewProjectModalProps = {
  onClose: () => void;
  onCreate?: (project: ProjectData) => void;
};

const fields = [
  { name: "name", label: "Project name", required: true },
  { name: "location", label: "Location", required: false },
  { name: "client", label: "Client", required: false },
] as const;

const dates = [
  { name: "startDate", label: "Start date" },
  { name: "plannedFinish", label: "Planned finish" },
] as const;

export default function NewProjectModal({
  onClose,
  onCreate,
}: NewProjectModalProps) {
  const [form, setForm] = useState<ProjectData>({
    name: "",
    location: "",
    client: "",
    floors: 1,
    startDate: "",
    plannedFinish: "",
  });

  const inputStyle =
    "w-full rounded-md border border-picto bg-surface px-3 py-2.5 text-sm text-primary outline-none focus:border-brand focus:ring-1 focus:ring-brand";
  const labelStyle = "mb-1 block text-xs font-semibold text-muted";
  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    onCreate?.(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        className="max-h-full w-full max-w-115 overflow-y-auto rounded-xl border border-picto bg-surface p-5 shadow-xl sm:p-6"
      >
        <h2
          id="new-project-title"
          className="mb-5 text-base font-bold text-primary"
        >
          New project
        </h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          {fields.map(({ name, label, required }) => (
            <div key={name}>
              <label htmlFor={name} className={labelStyle}>
                {label}
              </label>
              <input
                id={name}
                required={required}
                value={form[name]}
                onChange={(e) => setForm({ ...form, [name]: e.target.value })}
                className={inputStyle}
              />
            </div>
          ))}
          <div>
            <label htmlFor="floors" className={labelStyle}>
              Number of floors
            </label>
            <input
              id="floors"
              type="number"
              min={1}
              required
              value={form.floors}
              onChange={(e) =>
                setForm({ ...form, floors: Number(e.target.value) })
              }
              className={inputStyle}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {dates.map(({ name, label }) => (
              <div key={name}>
                <label htmlFor={name} className={labelStyle}>
                  {label}
                </label>
                <input
                  id={name}
                  type="date"
                  required
                  min={name === "plannedFinish" ? form.startDate : undefined}
                  value={form[name]}
                  onChange={(e) => setForm({ ...form, [name]: e.target.value })}
                  className={inputStyle}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-7">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-md border border-picto bg-surface px-3 py-2.5 text-sm font-semibold text-primary hover:bg-page"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-md bg-brand px-3 py-2.5 text-sm font-semibold text-white hover:bg-brand/90"
            >
              Create project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
