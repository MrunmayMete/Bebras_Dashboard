import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  Download,
  FileText,
  FlaskConical,
  GitCompareArrows,
  Layers,
  Lightbulb,
  Menu,
  Printer,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type { TabId } from '../lib/types';

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  hasRaw: boolean;
  hasFramework: boolean;
  hasCdm: boolean;
  onExportCsv: () => void;
  onPrintReport: () => void;
  onStartTour: () => void;
  mobileOpen: boolean;
  onToggleMobile: (open: boolean) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'upload', label: 'Data Upload', icon: Upload },
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'breakdown', label: 'Breakdowns', icon: Layers },
  { id: 'log', label: 'Processing Log', icon: FileText },
  { id: 'cdm', label: 'CDM Analysis', icon: Activity },
  { id: 'ttest', label: 'T-test', icon: GitCompareArrows },
  { id: 'recommendations', label: 'Recommendations', icon: Lightbulb },
  { id: 'thresholds', label: 'Thresholds', icon: SlidersHorizontal },
  { id: 'about', label: 'About Dashboard', icon: BookOpen },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  hasRaw,
  hasFramework,
  hasCdm,
  onExportCsv,
  onPrintReport,
  onStartTour,
  mobileOpen,
  onToggleMobile,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const ready = hasRaw && hasFramework;

  const content = (
    <div className="flex h-full flex-col justify-between bg-panel">
      <div>
        <div className="flex items-center justify-between border-b border-hairline px-4 py-4">
          {!collapsed && (
            <div>
              <div className="font-serif text-lg font-semibold leading-tight tracking-tight text-ink">
                Bebras Skills
              </div>
              <div className="text-[11px] text-ink-soft">Computational Thinking Suite</div>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden rounded p-1.5 text-ink-soft hover:bg-panel-subtle hover:text-ink lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onToggleMobile(false)}
            className="rounded p-1.5 text-ink-soft hover:bg-panel-subtle lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav className="space-y-0.5 p-2" aria-label="Primary sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onToggleMobile(false);
                }}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                className={`flex w-full items-center gap-2.5 rounded px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-soft hover:bg-panel-subtle hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="mx-3 mt-4 rounded border border-hairline bg-canvas p-3 text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-ink">
              <FlaskConical className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Setup checklist
            </div>
            <ul className="space-y-1 text-ink-soft">
              <li className="flex items-center justify-between">
                <span>Raw scores CSV</span>
                <span className={hasRaw ? 'font-medium text-accent' : 'text-ink-soft/70'}>
                  {hasRaw ? 'Loaded' : 'Needed'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Q-matrix framework</span>
                <span className={hasFramework ? 'font-medium text-accent' : 'text-ink-soft/70'}>
                  {hasFramework ? 'Loaded' : 'Needed'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>CDM model fit</span>
                <span className={hasCdm ? 'font-medium text-accent' : 'text-ink-soft/70'}>
                  {hasCdm ? 'Ready' : 'Optional'}
                </span>
              </li>
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-1.5 border-t border-hairline p-3">
        <button
          type="button"
          onClick={onExportCsv}
          disabled={!ready}
          className="flex w-full items-center justify-center gap-2 rounded border border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-45"
          title="Download processed student dataset as CSV"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Export CSV</span>}
        </button>
        <button
          type="button"
          onClick={onPrintReport}
          disabled={!ready}
          className="flex w-full items-center justify-center gap-2 rounded border border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-45"
          title="Generate printable PDF report"
        >
          <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Generate Report</span>}
        </button>
        <button
          type="button"
          onClick={() => {
            onStartTour();
            onToggleMobile(false);
          }}
          className="flex w-full items-center justify-center gap-2 rounded px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:bg-panel-subtle hover:text-ink"
          title="Open guided tour"
        >
          <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Guided tour</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`no-print hidden shrink-0 border-r border-hairline lg:block ${
          collapsed ? 'w-[64px]' : 'w-[228px]'
        } transition-all duration-150`}
      >
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-ink/30" onClick={() => onToggleMobile(false)} aria-hidden="true" />
          <aside className="relative z-10 h-full w-[250px] border-r border-hairline">{content}</aside>
        </div>
      )}
    </>
  );
}
