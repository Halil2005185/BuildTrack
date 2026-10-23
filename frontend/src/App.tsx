
import { useState } from "react";
import Sidebar, { type Page } from "../components/layout/Sidebar";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageTitle";
import NewProjectModal from "../components/features/projects/NewProjectModal";

const pageLabels: Record<Page, string> = {
  projects: "Company overview",
  estimation: "Cost & quantity estimation",
  management: "Project management",
  reports: "Reports",
  alerts: "Alerts",
};

export default function App() {
  const [activePage, setActivePage] = useState<Page>("projects");
  const [projects, setProjects] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const hasProjects = projects.length > 0;
  const createProject = (project: { name: string }) => {
    setProjects((prev) => [...prev, project.name]);
    setIsModalOpen(false);
  };
  
  return (
    <div className="min-h-screen bg-page lg:flex">
      <Sidebar activePage={activePage} onPageChange={setActivePage} />
      <main className="min-w-0 flex-1 p-4 sm:p-6">
        <PageHeader
          label={pageLabels[activePage]}
          title={activePage === "projects" ? "All projects" : "No project selected"}
        />
        {hasProjects ? (
          <div>{/*later */}</div>
        ) : (
          <EmptyState onNewProject={() => setIsModalOpen(true)} />
        )}
      </main>
      {isModalOpen && (
        <NewProjectModal
          onClose={() => setIsModalOpen(false)}
          onCreate={createProject}
        />
      )}
    </div>
  );
}
