import {
  LayoutGrid,
  Calculator,
  SlidersHorizontal,
  ChartNoAxesColumn,
  TriangleAlert,
} from "lucide-react";

const navigation = [
  { id: "projects", label: "All projects", icon: LayoutGrid },
  { id: "estimation", label: "Cost & quantity estimation", icon: Calculator },
  { id: "management", label: "Project management", icon: SlidersHorizontal },
  { id: "reports", label: "Reports", icon: ChartNoAxesColumn },
  { id: "alerts", label: "Alerts", icon: TriangleAlert },
] as const;

export type Page = (typeof navigation)[number]["id"];
type SidebarProps = {
  activePage: Page;
  onPageChange: (page: Page) => void;
};

export default function Sidebar({ activePage, onPageChange }: SidebarProps) {
  return (
    <aside className="w-full shrink-0 border-b border-picto bg-muted/5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:flex-col lg:border-r lg:border-b-0">
      <div className="border-t-8 border-brand px-4 py-5">
        <h1 className="text-xl font-extrabold tracking-tight text-primary">
          SITEBOARD
        </h1>
        <p className="mt-1 text-xs tracking-wide text-muted">
          SMART CONSTRUCTION MANAGER
        </p>
      </div>
      <nav className="flex min-w-0 gap-2 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-y-auto lg:pb-4">
        <p className="hidden px-1 pt-2 pb-1 text-xs font-bold tracking-widest text-muted lg:block">
          COMPANY
        </p>
        {navigation.map(({ id, label, icon: Icon }, index) => (
          <div key={id} className="contents lg:block">
            {index === 1 && (
              <div className="hidden lg:block">
                <p className="px-1 pt-4 pb-1 text-xs font-bold tracking-widest text-muted">
                  PROJECT
                </p>
                <div className="mb-2 rounded-md border border-picto px-3 py-2.5 text-sm text-muted">
                  No projects yet
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => onPageChange(id)}
              className={`flex shrink-0 cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors lg:w-full ${
                activePage === id
                  ? "border-l-4 border-brand bg-sidebar-active font-medium text-primary"
                  : "text-primary hover:bg-sidebar-active/60"
              }`}
            >
              <Icon size={17} className="shrink-0" />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          </div>
        ))}
      </nav>
      <div className="hidden border-t border-picto px-4 py-4 lg:block">
        <p className="text-xs leading-5 text-muted">
          Prototype · your data is kept in this browser.
        </p>
      </div>
    </aside>
  );
}
