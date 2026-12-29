import {
  Activity,
  BookOpen,
  Building2,
  Compass,
  Download,
  FileText,
  FlaskConical,
  Gauge,
  GitCompareArrows,
  Globe2,
  Grid3x3,
  Layers,
  LayoutGrid,
  Lightbulb,
  Menu,
  Network,
  Printer,
  Scale,
  SlidersHorizontal,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { CdmValidityStatus } from '../lib/cdmProvenance';
import { isNavItemDatasetReady, NAV_GROUPS, type NavItemConfig } from '../lib/navigation';
import type { WorkspaceTabId } from '../lib/types';

interface SidebarProps {
  activeTab: WorkspaceTabId;
  onSelectTab: (tab: WorkspaceTabId) => void;
  hasRaw: boolean;
  hasFramework: boolean;
  cdmStatus: CdmValidityStatus;
  onExportCsv: () => void;
  onPrintReport: () => void;
  onStartTour: () => void;
  mobileOpen: boolean;
  onToggleMobile: (open: boolean) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const ICONS: Record<NavItemConfig['iconKey'], React.ComponentType<{ className?: string }>> = {
  upload: Upload,
  sliders: SlidersHorizontal,
  layout: LayoutGrid,
  users: Users,
  building: Building2,
  layers: Layers,
  globe: Globe2,
  grid: Grid3x3,
  network: Network,
  scale: Scale,
  activity: Activity,
  compare: GitCompareArrows,
  lightbulb: Lightbulb,
  gauge: Gauge,
  file: FileText,
  book: BookOpen,
};

export function Sidebar({
  activeTab,
  onSelectTab,
  hasRaw,
  hasFramework,
  cdmStatus,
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
    <div className="flex h-full flex-col justify-between overflow-hidden bg-panel">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between border-b border-hairline px-4 py-3.5">
          {!collapsed && (
            <div className="font-serif text-lg font-semibold leading-tight tracking-tight text-ink">
              Bebras Skills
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

        <nav className="space-y-2 p-2" aria-label="Primary sections">
          {NAV_GROUPS.map((group, groupIdx) => {
            const headingId = `nav-group-${group.id}`;
            return (
              <div
                key={group.id}
                role="group"
                aria-labelledby={!collapsed ? headingId : undefined}
                aria-label={collapsed ? group.label : undefined}
                className={groupIdx > 0 && collapsed ? 'border-t border-hairline pt-2' : undefined}
              >
                {!collapsed && (
                  <div
                    id={headingId}
                    className="px-3 pb-0.5 pt-0.5 text-[10px] font-semibold uppercase tracking-widest text-ink-soft/80"
                  >
                    {group.label}
                  </div>
                )}
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = ICONS[item.iconKey];
                    const active = activeTab === item.id;
                    const itemReady = isNavItemDatasetReady(item, hasRaw, hasFramework);
                    const needsHint = !itemReady ? 'Requires raw scores & Q-matrix (opens empty state)' : undefined;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectTab(item.id);
                          onToggleMobile(false);
                        }}
                        aria-current={active ? 'page' : undefined}
                        data-dataset-ready={itemReady ? 'true' : 'false'}
                        title={
                          collapsed
                            ? needsHint
                              ? `${group.label} · ${item.label} — ${needsHint}`
                              : `${group.label} · ${item.label}`
                            : needsHint
                        }
                        aria-label={collapsed ? item.label : undefined}
                        className={`flex w-full items-center gap-2.5 rounded px-3 py-1 text-left text-[13px] font-medium transition-colors ${
                          active
                            ? 'bg-accent-soft text-accent'
                            : itemReady
                              ? 'text-ink-soft hover:bg-panel-subtle hover:text-ink'
                              : 'text-ink-soft/75 hover:bg-panel-subtle hover:text-ink'
                        }`}
                      >
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${!itemReady && !active ? 'opacity-65' : ''}`}
                          aria-hidden="true"
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="mx-3 mb-2 mt-1 rounded border border-hairline bg-canvas px-3 py-2 text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-ink">
              <FlaskConical className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Setup checklist
            </div>
            <ul className="space-y-1 text-ink-soft">
              <li className="flex items-center justify-between">
                <span>Raw scores</span>
                <span className={hasRaw ? 'font-medium text-accent' : 'text-ink-soft/70'}>
                  {hasRaw ? 'Loaded' : 'Needed'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Q-matrix</span>
                <span className={hasFramework ? 'font-medium text-accent' : 'text-ink-soft/70'}>
                  {hasFramework ? 'Loaded' : 'Needed'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>CDM model fit</span>
                <span
                  className={
                    cdmStatus === 'current'
                      ? 'font-medium text-accent'
                      : cdmStatus === 'stale' || cdmStatus === 'unavailable'
                        ? 'font-medium text-amber'
                        : 'text-ink-soft/70'
                  }
                >
                  {cdmStatus === 'current'
                    ? 'Current'
                    : cdmStatus === 'stale'
                      ? 'Stale'
                      : cdmStatus === 'unavailable'
                        ? 'Unverified'
                        : 'Optional'}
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
          collapsed ? 'w-[64px]' : 'w-[258px]'
        } transition-all duration-150`}
      >
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-ink/30" onClick={() => onToggleMobile(false)} aria-hidden="true" />
          <aside className="relative z-10 h-full w-[268px] border-r border-hairline">{content}</aside>
        </div>
      )}
    </>
  );
}
