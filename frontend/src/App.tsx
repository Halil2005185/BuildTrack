import { useState, useSyncExternalStore } from "react";
import { AppShell } from "./components/layout/AppShell";
import type { AppView } from "./components/layout/Sidebar";
import { ProjectDialog } from "./features/projects/ProjectDialog";
import { InMemoryConstructionRepository } from "./repositories/mock/InMemoryConstructionRepository";
import type { CreateProjectInput } from "./types/project";

const repository = new InMemoryConstructionRepository();

export default function App() {
  const snapshot = useSyncExternalStore(
    repository.subscribe,
    repository.getSnapshot,
  );

  const [view, setView] = useState<AppView>("overview");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(
    snapshot.projects[0]?.id ?? null,
  );
  const [projectDialog, setProjectDialog] = useState<"new" | "edit" | null>(
    null,
  );
  const activeProject =
    snapshot.projects.find((project) => project.id === activeProjectId) ??
    snapshot.projects[0];

  function navigate(nextView: AppView, projectId?: string) {
    if (projectId) setActiveProjectId(projectId);
    setView(nextView);
  }
  async function saveProject(input: CreateProjectInput) {
    if (projectDialog === "edit" && activeProject) {
      await repository.updateProject(activeProject.id, input);
    } else {
      const project = await repository.createProject(input);
      setActiveProjectId(project.id);
    }

    setProjectDialog(null);
  }

  async function deleteProject(projectId: string) {
    const project = snapshot.projects.find((item) => item.id === projectId);
    if (!project) return;
    if (
      !window.confirm(
        `Delete project "${project.name}" and its in-memory data?`,
      )
    ) {
      return;
    }
    await repository.deleteProject(projectId);

    const remaining = repository.getSnapshot().projects;
    setActiveProjectId(remaining[0]?.id ?? null);
    setView("overview");
  }

  async function clearAllData() {
    if (
      !window.confirm(
        "Clear all current in-memory project data? Refreshing the page restores the sample data.",
      )
    ) {
      return;
    }
    await repository.clearAllData();
    setActiveProjectId(null);
    setView("overview");
  }

  const page = (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-primary">Projects</h1>
        <button
          onClick={() => setProjectDialog("new")}
          className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-hover"
        >
          New Project
        </button>
      </div>
      {snapshot.projects.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8 text-center">
          <p className="text-muted">No projects available.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {snapshot.projects.map((project) => (
            <div
              key={project.id}
              className="rounded-xl border border-line bg-surface p-4"
            >
              <h2 className="text-lg font-semibold text-primary">
                {project.name}
              </h2>
              <p className="mt-2 text-sm text-muted">{project.status}</p>
              <div className="mt-4 flex gap-4">
                <button
                  onClick={() => {
                    setActiveProjectId(project.id);
                    setProjectDialog("edit");
                  }}
                  className="text-sm font-medium text-brand"
                >
                  Edit
                </button>
                <button
                  onClick={() => void deleteProject(project.id)}
                  className="text-sm font-medium text-danger"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      <AppShell
        view={view}
        onNavigate={navigate}
        projects={snapshot.projects}
        activeProjectId={activeProject?.id ?? null}
        onSelectProject={setActiveProjectId}
        onClearData={() => void clearAllData()}
      >
        {page}
      </AppShell>
      {projectDialog && (
        <ProjectDialog
          project={projectDialog === "edit" ? activeProject : undefined}
          onClose={() => setProjectDialog(null)}
          onSave={saveProject}
        />
      )}
    </>
  );
}
