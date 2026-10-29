import { useMemo, useState } from "react";
import { AppShell } from "./components/layout/AppShell";
import type { AppView } from "./components/layout/Sidebar";
import { OverviewPage } from "./features/overview/OverviewPage";
import { EstimationPage } from "./features/estimation/EstimationPage";
import { ManagementPage } from "./features/management/ManagementPage";
import { ReportsPage } from "./features/reports/ReportsPage";
import { AlertsPage } from "./features/alerts/AlertsPage";
import { ProjectDialog } from "./features/projects/ProjectDialog";
import { useConstructionApp } from "./hooks/useConstructionApp";
import type { CreateProjectInput } from "./types/project";

export default function App() {
  const { snapshot, service } = useConstructionApp();
  const [view, setView] = useState<AppView>("overview");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(
    snapshot.projects[0]?.id ?? null,
  );
  const [projectDialog, setProjectDialog] = useState<"new" | "edit" | null>(
    null,
  );
  const activeProject = useMemo(
    () =>
      snapshot.projects.find((project) => project.id === activeProjectId) ??
      snapshot.projects[0], 
    [snapshot.projects, activeProjectId],
  );
  function navigate(nextView: AppView, projectId?: string) {
    if (projectId) setActiveProjectId(projectId);
    setView(nextView);
  }
  async function saveProject(input: CreateProjectInput) {
    if (projectDialog === "edit" && activeProject) {
      await service.updateProject(activeProject.id, input);
    } else {
      const project = await service.createProject(input);
      setActiveProjectId(project.id);
    }
    setProjectDialog(null);
  }
  async function deleteActiveProject() {
    if (!activeProject) return;
    if (
      !window.confirm(
        `Delete project “${activeProject.name}” and its in-memory data?`,
      )
    )
      return;
    await service.deleteProject(activeProject.id);
    const remaining = snapshot.projects.filter(
      (project) => project.id !== activeProject.id,
    );
    setActiveProjectId(remaining[0]?.id ?? null);
    setView("overview");
  }
  async function clearAllData() {
    if (
      !window.confirm(
        "Clear all current in-memory project data? Refreshing the page restores the sample data.",
      )
    )
      return;
    await service.clearAllData();
    setActiveProjectId(null);
    setView("overview");
  }

  const page = (() => {
    switch (view) {
      case "estimation":
        return (
          <EstimationPage
            project={activeProject}
            onCreateProject={() => setProjectDialog("new")}
          />
        );
      case "management":
        return (
          <ManagementPage
            project={activeProject}
            onEditProject={() => setProjectDialog("edit")}
            onDeleteProject={() => void deleteActiveProject()}
            onCreateProject={() => setProjectDialog("new")}
          />
        );
      case "reports":
        return (
          <ReportsPage
            project={activeProject}
            onCreateProject={() => setProjectDialog("new")}
          />
        );
      case "alerts":
        return (
          <AlertsPage
            project={activeProject}
            onCreateProject={() => setProjectDialog("new")}
          />
        );
      default:
        return (
          <OverviewPage
            onCreateProject={() => setProjectDialog("new")}
            onNavigate={navigate}
          />
        );
    }
  })();
  return (
    <>
      <AppShell
        view={view}
        onNavigate={setView}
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
