import { useMemo, useRef, useState } from 'react';
import { Filter, Menu } from 'lucide-react';
import {
  DEFAULT_THRESHOLDS,
  SKILLS,
  type CdmResult,
  type CompareQInfo,
  type CsvLibraryEntry,
  type FrameworkCandidate,
  type FrameworkData,
  type GeneratedInsight,
  type LogEntry,
  type MasterySource,
  type PendingUnassignedFile,
  type PendingXlsxSheet,
  type ResolvedQMatrix,
  type RoleKey,
  type TabId,
  type ThresholdSettings,
  type TtestRun,
  type WorkspaceTabId,
} from './lib/types';
import {
  computeAllExtremes,
  computeNumericColumnRange,
  computeStudentTotalPercent,
  dedupeRows,
  detectRoleColumns,
  detectRoleFromName,
  detectUnclaimedColumns,
  isNAColumn,
  matchFrameworkQuestions,
  parseFrameworkRows,
  processSummaryFile,
  studentOverallSkillPercents,
  studentTierSkillPercents,
  triggerCsvDownload,
} from './lib/parser';
import { getActiveSkillMatrix, serializeFilterState } from './lib/cdm';
import {
  appendExportMetadata,
  assembleCdmContextSignatures,
  buildCdmExportMetadata,
  computeCohortSignature,
  computeDatasetSignature,
  computeQMatrixSignature,
  validateCdmProvenance,
} from './lib/cdmProvenance';
import { getNavMeta, resolveWorkspaceTab, shouldShowFilterBar } from './lib/navigation';
import { computeAllRecommendations, type RecommendationItem } from './lib/recommendations';
import { createSampleDatasetBundle } from './lib/sampleData';
import { parseUploadedFile } from './lib/fileParsing';
import { Sidebar } from './components/Sidebar';
import { FilterSidebar, type FilterDef } from './components/FilterSidebar';
import { UploadTab } from './components/UploadTab';
import { DashboardTab } from './components/DashboardTab';
import { BreakdownTab } from './components/BreakdownTab';
import type { BreakdownDimension } from './lib/breakdowns';
import { LogTab } from './components/LogTab';
import { CdmTab } from './components/CdmTab';
import { TtestTab } from './components/TtestTab';
import { RecommendationsTab } from './components/RecommendationsTab';
import { ThresholdsTab } from './components/ThresholdsTab';
import { AboutTab } from './components/AboutTab';
import { GuidedTour } from './components/GuidedTour';
import { PrintReport } from './components/PrintReport';
import {
  BlueprintPreview,
  ConfigWorkspace,
  ItemQualityPreview,
  StudentsPreview,
} from './components/WorkspacePreviews';

const COHORT_SECTIONS = ['overview', 'overall', 'skills', 'tier', 'mastery', 'support'];
const SCHOOL_SECTIONS = ['schools', 'clusters'];
const CORRELATION_SECTIONS = ['patterns'];

export default function App() {
  const nextIdRef = useRef(1);
  const allocId = () => nextIdRef.current++;

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('upload');
  const [breakdownDim, setBreakdownDim] = useState<BreakdownDimension>('category');
  const [cdmSubView, setCdmSubView] = useState<'dina' | 'compareq'>('dina');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true));

  const [library, setLibrary] = useState<CsvLibraryEntry[]>([]);
  const [activeRawId, setActiveRawId] = useState<number | null>(null);
  const [activeFrameworkId, setActiveFrameworkId] = useState<number | null>(null);
  const [resolvedQ, setResolvedQ] = useState<ResolvedQMatrix | null>(null);
  const [pendingXlsxSheets, setPendingXlsxSheets] = useState<PendingXlsxSheet[]>([]);
  const [pendingUnassigned, setPendingUnassigned] = useState<PendingUnassignedFile[]>([]);
  const [showFrameworkWizard, setShowFrameworkWizard] = useState(false);
  const [showRawReconsiderBanner, setShowRawReconsiderBanner] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [colOverrides, setColOverrides] = useState<Partial<Record<RoleKey, number>>>({});
  const [questionOverrides, setQuestionOverrides] = useState<Record<number, number>>({});
  const [filterState, setFilterState] = useState<Record<number, Set<string>>>({});
  const [masterySource, setMasterySource] = useState<MasterySource>('scoring');
  const [thresholds, setThresholds] = useState<ThresholdSettings>(DEFAULT_THRESHOLDS);

  const [cdmResult, setCdmResult] = useState<CdmResult | null>(null);
  const [compareQInfo, setCompareQInfo] = useState<CompareQInfo | null>(null);
  const [ttestRuns, setTtestRuns] = useState<TtestRun[]>([]);
  const [activeTtestRunId, setActiveTtestRunId] = useState<number | null>(null);

  const [insights, setInsights] = useState<Record<string, GeneratedInsight>>({});
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    overview: false,
    overall: false,
    skills: false,
    tier: false,
    mastery: false,
    patterns: false,
    clusters: false,
    support: false,
    schools: false,
    dimensions: false,
  });

  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  const [printMode, setPrintMode] = useState<'full' | 'recommendations'>('full');
  const [printRecs, setPrintRecs] = useState<RecommendationItem[]>([]);

  const rawFiles = useMemo(() => library.filter((f) => f.role === 'raw'), [library]);
  const fwFiles = useMemo(() => library.filter((f) => f.role === 'framework'), [library]);

  const frameworkCandidates = useMemo<FrameworkCandidate[]>(() => {
    return fwFiles.map((f) => {
      const parsed = parseFrameworkRows(f.rows);
      return {
        id: f.id,
        label: f.label,
        rows: f.rows,
        questionNames: parsed.names,
        vectors: parsed.vectors,
      };
    });
  }, [fwFiles]);

  const activeRawEntry = useMemo(
    () => rawFiles.find((f) => f.id === activeRawId) ?? rawFiles[0] ?? null,
    [rawFiles, activeRawId],
  );
  const activeFrameworkEntry = useMemo(
    () => fwFiles.find((f) => f.id === activeFrameworkId) ?? fwFiles[0] ?? null,
    [fwFiles, activeFrameworkId],
  );

  // Derived pipeline (Stages 1 & 2)
  const pipeline = useMemo(() => {
    const logs: LogEntry[] = [];
    const rawRows = activeRawEntry?.rows ?? null;
    const rawHeader = rawRows?.[0]?.map((h) => String(h ?? '')) ?? [];

    const emptyRoles = detectRoleColumns([], {}).roleCols;
    if (!rawRows || rawHeader.length === 0) {
      return {
        logs,
        rawHeader: [] as string[],
        roleCols: emptyRoles,
        studentsDeduped: [] as string[][],
        duplicatesRemoved: 0,
        blankUsernameRows: 0,
        placeholderUsernameRows: [],
        duplicateGroupDetails: [],
        framework: null as FrameworkData | null,
        identifiedQuestions: [],
        allMatched: [],
        extremes: computeAllExtremes([]),
        unclaimedAutoFilters: [] as Array<{ col: number; label: string }>,
      };
    }

    const roleDet = detectRoleColumns(rawHeader, colOverrides);
    logs.push(...roleDet.logs);

    const ded = dedupeRows(rawRows, roleDet.roleCols.username);
    logs.push({
      phase: 'raw',
      level: ded.duplicatesRemoved > 0 ? 'warn' : 'ok',
      text: `Deduplication kept ${ded.studentsDeduped.length} student row(s), removed ${ded.duplicatesRemoved} duplicate row(s), preserved ${ded.blankUsernameRows} blank and ${ded.placeholderUsernameRows.length} placeholder username row(s).`,
    });

    const numRange = computeNumericColumnRange(rawHeader, ded.studentsDeduped);
    logs.push(...numRange.logs);

    let framework: FrameworkData | null = null;
    if (resolvedQ) {
      framework = { questionNames: resolvedQ.questionNames, vectors: resolvedQ.vectors };
      logs.push({
        phase: 'framework',
        level: 'ok',
        text: `Using resolved Q-matrix (${resolvedQ.sourceLabel}) with ${framework.questionNames.length} question(s).`,
      });
    } else if (activeFrameworkEntry) {
      const parsed = parseFrameworkRows(activeFrameworkEntry.rows);
      framework = { questionNames: parsed.names, vectors: parsed.vectors };
      logs.push({
        phase: 'framework',
        level: 'ok',
        text: `Parsed "${activeFrameworkEntry.label}": ${parsed.names.length} unique question(s) (${parsed.dupCount} duplicate(s) merged, ${parsed.skipped} short row(s) skipped).`,
      });
    }

    const matched = matchFrameworkQuestions(framework, rawHeader, numRange.range, questionOverrides);
    logs.push(...matched.logs);

    const extremes = computeAllExtremes(matched.identifiedQuestions);
    const unclaimed = detectUnclaimedColumns(rawHeader, ded.studentsDeduped, roleDet.roleCols, matched.allMatched);

    return {
      logs,
      rawHeader,
      roleCols: roleDet.roleCols,
      studentsDeduped: ded.studentsDeduped,
      duplicatesRemoved: ded.duplicatesRemoved,
      blankUsernameRows: ded.blankUsernameRows,
      placeholderUsernameRows: ded.placeholderUsernameRows,
      duplicateGroupDetails: ded.duplicateGroupDetails,
      framework,
      identifiedQuestions: matched.identifiedQuestions,
      allMatched: matched.allMatched,
      extremes,
      unclaimedAutoFilters: unclaimed.autoFilters,
    };
  }, [activeRawEntry, activeFrameworkEntry, resolvedQ, colOverrides, questionOverrides]);

  // Filter definitions (role filters + unclaimed text columns)
  const filterDefs = useMemo<FilterDef[]>(() => {
    if (!activeRawEntry || pipeline.studentsDeduped.length === 0) return [];
    const candidates: Array<{ col: number; label: string }> = [
      { col: pipeline.roleCols.group, label: 'Category' },
      { col: pipeline.roleCols.language, label: 'Language' },
      { col: pipeline.roleCols.gender, label: 'Gender' },
      { col: pipeline.roleCols.state, label: 'State' },
      { col: pipeline.roleCols.district, label: 'District' },
      { col: pipeline.roleCols.school, label: 'School Name' },
      { col: pipeline.roleCols.standard, label: 'Standard' },
      { col: pipeline.roleCols.achievement, label: 'Achievement' },
      { col: pipeline.roleCols.pm, label: 'Program Manager' },
      { col: pipeline.roleCols.instructor, label: 'Instructor' },
      { col: pipeline.roleCols.lead, label: 'Lead' },
      ...pipeline.unclaimedAutoFilters,
    ];
    const seen = new Set<number>();
    const defs: FilterDef[] = [];
    for (const c of candidates) {
      if (c.col < 0 || seen.has(c.col)) continue;
      if (isNAColumn(activeRawEntry.rows, c.col)) continue;
      seen.add(c.col);
      const valSet = new Set<string>();
      pipeline.studentsDeduped.forEach((r) => {
        valSet.add(String(r[c.col] ?? '').trim() || '#NA');
      });
      if (valSet.size > 0) {
        defs.push({ col: c.col, label: c.label, options: [...valSet].sort((a, b) => a.localeCompare(b)) });
      }
    }
    return defs;
  }, [activeRawEntry, pipeline]);

  // Apply active cohort filters
  const filteredStudents = useMemo(() => {
    const activeEntries = Object.entries(filterState)
      .map(([k, s]) => [Number(k), s] as const)
      .filter(([, s]) => s.size > 0);
    if (activeEntries.length === 0) return pipeline.studentsDeduped;
    return pipeline.studentsDeduped.filter((row) =>
      activeEntries.every(([col, set]) => {
        const val = String(row[col] ?? '').trim() || '#NA';
        return set.has(val);
      }),
    );
  }, [pipeline.studentsDeduped, filterState]);

  const scoringMatrix = useMemo(
    () =>
      filteredStudents.map((row) =>
        studentOverallSkillPercents(row, pipeline.identifiedQuestions, pipeline.extremes),
      ),
    [filteredStudents, pipeline.identifiedQuestions, pipeline.extremes],
  );

  const currentFilterSnap = useMemo(() => serializeFilterState(filterState), [filterState]);

  const datasetSignature = useMemo(
    () =>
      computeDatasetSignature(
        activeRawEntry?.rows ?? null,
        pipeline.rawHeader,
        pipeline.roleCols,
      ),
    [activeRawEntry, pipeline.rawHeader, pipeline.roleCols],
  );

  const qMatrixSignature = useMemo(
    () =>
      computeQMatrixSignature(
        pipeline.framework,
        resolvedQ,
        pipeline.identifiedQuestions,
      ),
    [pipeline.framework, resolvedQ, pipeline.identifiedQuestions],
  );

  const cohortSignature = useMemo(
    () => computeCohortSignature(filteredStudents, pipeline.identifiedQuestions),
    [filteredStudents, pipeline.identifiedQuestions],
  );

  const cdmContext = useMemo(
    () =>
      assembleCdmContextSignatures({
        datasetSignature,
        datasetLabel: activeRawEntry?.label ?? '',
        qMatrixSignature,
        qMatrixLabel: resolvedQ ? resolvedQ.sourceLabel : activeFrameworkEntry?.label ?? '',
        cohortSignature,
        cohortSize: filteredStudents.length,
        itemCount: pipeline.identifiedQuestions.length,
        filterSnapshot: currentFilterSnap,
        rule: thresholds.cdmBinarizeRule,
      }),
    [
      datasetSignature,
      activeRawEntry,
      qMatrixSignature,
      resolvedQ,
      activeFrameworkEntry,
      cohortSignature,
      filteredStudents.length,
      pipeline.identifiedQuestions.length,
      currentFilterSnap,
      thresholds.cdmBinarizeRule,
    ],
  );

  const cdmValidation = useMemo(
    () => validateCdmProvenance(cdmResult, cdmContext),
    [cdmResult, cdmContext],
  );

  const validCdmResult = cdmValidation.isValid ? cdmResult : null;
  const effectiveMasterySource: MasterySource =
    masterySource === 'cdm' && cdmValidation.isValid ? 'cdm' : 'scoring';

  const activeSkillMatrix = useMemo(
    () => getActiveSkillMatrix(filteredStudents, scoringMatrix, effectiveMasterySource, validCdmResult),
    [filteredStudents, scoringMatrix, effectiveMasterySource, validCdmResult],
  );

  const tierPercents = useMemo(
    () =>
      filteredStudents.map((row) =>
        studentTierSkillPercents(row, pipeline.identifiedQuestions, pipeline.extremes),
      ),
    [filteredStudents, pipeline.identifiedQuestions, pipeline.extremes],
  );

  const recommendations = useMemo(
    () =>
      computeAllRecommendations({
        students: filteredStudents,
        roleCols: pipeline.roleCols,
        skillMatrix: activeSkillMatrix,
        tierPercents,
        identifiedQuestions: pipeline.identifiedQuestions,
        allMatched: pipeline.allMatched,
        thresholds,
        masterySource: effectiveMasterySource,
        cdmResult: validCdmResult,
        compareQInfo,
        ttestRuns,
      }),
    [
      filteredStudents,
      pipeline.roleCols,
      activeSkillMatrix,
      tierPercents,
      pipeline.identifiedQuestions,
      pipeline.allMatched,
      thresholds,
      effectiveMasterySource,
      validCdmResult,
      compareQInfo,
      ttestRuns,
    ],
  );

  const multiFileSummaries = useMemo(() => {
    return rawFiles
      .map((f) => processSummaryFile(f.rows, f.label, pipeline.framework, thresholds.benchmark))
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [rawFiles, pipeline.framework, thresholds.benchmark]);

  // Actions
  const handleFilesSelected = async (fileList: FileList, targetRole?: 'raw' | 'framework') => {
    setUploadError(null);
    const addedRawIds: number[] = [];
    const addedFwIds: number[] = [];
    const newXlsx: PendingXlsxSheet[] = [];
    const newUnassigned: PendingUnassignedFile[] = [];
    const newLibrary: CsvLibraryEntry[] = [];

    try {
      for (const file of Array.from(fileList)) {
        const parsed = await parseUploadedFile(file);
        if (parsed.kind === 'xlsx' && parsed.sheets.length > 1) {
          parsed.sheets.forEach((s) => {
            newXlsx.push({
              id: allocId(),
              label: s.label,
              rows: s.rows,
              suggestedRole: targetRole ?? detectRoleFromName(s.label),
            });
          });
        } else {
          const sheet = parsed.sheets[0];
          if (!sheet || sheet.rows.length < 2) continue;
          const role = targetRole ?? detectRoleFromName(sheet.label);
          if (role) {
            const id = allocId();
            newLibrary.push({ id, label: sheet.label, rows: sheet.rows, role });
            if (role === 'raw') addedRawIds.push(id);
            else addedFwIds.push(id);
          } else {
            newUnassigned.push({ id: allocId(), label: sheet.label, rows: sheet.rows });
          }
        }
      }

      if (newLibrary.length > 0) {
        setLibrary((prev) => [...prev, ...newLibrary]);
        if (activeRawId === null && addedRawIds.length > 0) setActiveRawId(addedRawIds[0]);
        if (activeFrameworkId === null && addedFwIds.length > 0) setActiveFrameworkId(addedFwIds[0]);
        const totalFw = fwFiles.length + addedFwIds.length;
        if (totalFw > 1 && addedFwIds.length > 0) setShowFrameworkWizard(true);
      }
      if (newXlsx.length > 0) setPendingXlsxSheets((prev) => [...prev, ...newXlsx]);
      if (newUnassigned.length > 0) setPendingUnassigned((prev) => [...prev, ...newUnassigned]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to read uploaded file.');
    }
  };

  const handleLoadSampleData = () => {
    setUploadError(null);
    const bundle = createSampleDatasetBundle();
    const idProto = allocId();
    const idProp = allocId();
    const idFwA = allocId();
    const idFwB = allocId();

    setLibrary([
      { id: idProto, label: bundle.prototypeRaw.label, rows: bundle.prototypeRaw.rows, role: 'raw' },
      { id: idProp, label: bundle.propagateRaw.label, rows: bundle.propagateRaw.rows, role: 'raw' },
      { id: idFwA, label: bundle.frameworkA.label, rows: bundle.frameworkA.rows, role: 'framework' },
      { id: idFwB, label: bundle.frameworkB.label, rows: bundle.frameworkB.rows, role: 'framework' },
    ]);
    setActiveRawId(idProto);
    setActiveFrameworkId(idFwA);
    setResolvedQ(null);
    setFilterState({});
    setColOverrides({});
    setQuestionOverrides({});
    setShowFrameworkWizard(true);
    setActiveTab('cohort');
  };

  const handleConfirmXlsxSheet = (id: number, role: 'raw' | 'framework' | 'skip') => {
    const sheet = pendingXlsxSheets.find((s) => s.id === id);
    setPendingXlsxSheets((prev) => prev.filter((s) => s.id !== id));
    if (!sheet || role === 'skip') return;
    const newId = allocId();
    setLibrary((prev) => [...prev, { id: newId, label: sheet.label, rows: sheet.rows, role }]);
    if (role === 'raw' && activeRawId === null) setActiveRawId(newId);
    if (role === 'framework') {
      if (activeFrameworkId === null) setActiveFrameworkId(newId);
      if (fwFiles.length + 1 > 1) setShowFrameworkWizard(true);
    }
  };

  const handleAssignUnassigned = (id: number, role: 'raw' | 'framework' | 'skip') => {
    const item = pendingUnassigned.find((f) => f.id === id);
    setPendingUnassigned((prev) => prev.filter((f) => f.id !== id));
    if (!item || role === 'skip') return;
    const newId = allocId();
    setLibrary((prev) => [...prev, { id: newId, label: item.label, rows: item.rows, role }]);
    if (role === 'raw' && activeRawId === null) setActiveRawId(newId);
    if (role === 'framework') {
      if (activeFrameworkId === null) setActiveFrameworkId(newId);
      if (fwFiles.length + 1 > 1) setShowFrameworkWizard(true);
    }
  };

  const handleSelectActiveRaw = (id: number) => {
    if (id !== activeRawId && fwFiles.length > 1) {
      setShowRawReconsiderBanner(true);
    }
    setActiveRawId(id);
    setFilterState({});
    setColOverrides({});
    setQuestionOverrides({});
  };

  const handleRemoveLibraryItem = (id: number) => {
    setLibrary((prev) => prev.filter((f) => f.id !== id));
    if (activeRawId === id) setActiveRawId(null);
    if (activeFrameworkId === id) setActiveFrameworkId(null);
  };

  const handleExportProcessedCsv = () => {
    if (filteredStudents.length === 0) return;
    const header = [
      ...pipeline.rawHeader,
      'BonusFree_Total_Pct',
      ...SKILLS.map((s) => `Skill_${s}_${effectiveMasterySource === 'cdm' ? 'CDM' : 'Score'}`),
    ];
    const rows = filteredStudents.map((row, i) => [
      ...row,
      computeStudentTotalPercent(row, pipeline.identifiedQuestions)?.toFixed(2) ?? '',
      ...activeSkillMatrix[i].map((v) => (v !== null ? v.toFixed(2) : '')),
    ]);
    const exportMeta: Record<string, string> = {
      Mastery_Source: effectiveMasterySource,
      ...buildCdmExportMetadata(cdmValidation, validCdmResult?.provenance),
    };
    triggerCsvDownload(appendExportMetadata([header, ...rows], exportMeta), 'bebras_processed_dataset.csv');
  };

  const triggerPrintFull = () => {
    setPrintMode('full');
    setTimeout(() => window.print(), 80);
  };

  const triggerPrintRecs = (items: RecommendationItem[]) => {
    setPrintRecs(items);
    setPrintMode('recommendations');
    setTimeout(() => window.print(), 80);
  };

  const handleSelectTab = (tab: WorkspaceTabId) => {
    setActiveTab(tab);
    if (tab === 'categories') {
      setBreakdownDim('category');
    } else if (tab === 'demographics') {
      setBreakdownDim((prev) => (prev === 'category' ? 'language' : prev));
    } else if (tab === 'schools') {
      setOpenSections((prev) => ({ ...prev, schools: true, clusters: true }));
    } else if (tab === 'correlations') {
      setOpenSections((prev) => ({ ...prev, patterns: true }));
    }
  };

  const handleRecNavigate = (tab: TabId, navKey: string) => {
    const resolved = resolveWorkspaceTab(tab, navKey);
    if (resolved === 'schools' || resolved === 'correlations' || resolved === 'cohort') {
      setActiveTab(resolved);
      setOpenSections((prev) => ({ ...prev, [navKey]: true }));
      setTimeout(() => {
        document.getElementById(`section-${navKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else if (resolved === 'cdm') {
      setCdmSubView(navKey === 'compareq' ? 'compareq' : 'dina');
      setActiveTab('cdm');
    } else {
      handleSelectTab(resolved);
    }
  };

  const activeNavMeta = getNavMeta(activeTab);
  const showFilters = shouldShowFilterBar(activeTab);

  const hasRaw = activeRawEntry !== null;
  const hasFramework = activeFrameworkEntry !== null || resolvedQ !== null;
  const masterySourceLabel =
    effectiveMasterySource === 'cdm'
      ? 'DINA posterior probabilities (current)'
      : 'Observed Bebras tier scoring (%)';

  return (
    <div className="min-h-screen overflow-x-clip bg-canvas text-ink">
      <div className="no-print flex min-h-screen">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          hasRaw={hasRaw}
          hasFramework={hasFramework}
          cdmStatus={cdmValidation.status}
          onExportCsv={handleExportProcessedCsv}
          onPrintReport={triggerPrintFull}
          onStartTour={() => {
            setTourStep(0);
            setTourOpen(true);
            setActiveTab('upload');
          }}
          mobileOpen={mobileMenuOpen}
          onToggleMobile={setMobileMenuOpen}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sticky top bar + horizontal filter bar */}
          <div className="no-print sticky top-0 z-20">
            <header className="flex items-center justify-between border-b border-hairline bg-panel/95 px-4 py-2.5 backdrop-blur-sm lg:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="rounded p-1.5 text-ink-soft hover:bg-panel-subtle lg:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="flex min-w-0 items-center gap-2 truncate text-xs text-ink-soft">
                  <span className="shrink-0 font-medium uppercase tracking-wider text-ink-soft/80">
                    {activeNavMeta.groupLabel}
                  </span>
                  <span aria-hidden="true" className="text-hairline">
                    /
                  </span>
                  <span className="truncate font-semibold text-ink">{activeNavMeta.label}</span>
                  {activeRawEntry && (
                    <span className="hidden truncate text-ink-soft md:inline">
                      <span aria-hidden="true"> · </span>
                      {activeRawEntry.label}
                      {pipeline.framework && (
                        <>
                          <span aria-hidden="true"> · </span>
                          {resolvedQ ? 'Resolved Q-matrix' : activeFrameworkEntry?.label}
                        </>
                      )}
                    </span>
                  )}
                </div>
              </div>
              {showFilters && (
                <button
                  type="button"
                  onClick={() => setFilterOpen((o) => !o)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent"
                >
                  <Filter className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span className="hidden sm:inline">{filterOpen ? 'Hide filters' : 'Filters'}</span>
                </button>
              )}
            </header>

            {showFilters && (
              <FilterSidebar
                open={filterOpen}
                onClose={() => setFilterOpen(false)}
                masterySource={masterySource}
                onChangeMasterySource={setMasterySource}
                cdmStatus={cdmValidation.status}
                filterDefs={filterDefs}
                filterState={filterState}
                onToggleFilterValue={(col, val) => {
                  setFilterState((prev) => {
                    const cur = new Set(prev[col] ?? []);
                    if (cur.has(val)) cur.delete(val);
                    else cur.add(val);
                    return { ...prev, [col]: cur };
                  });
                }}
                onClearFilterCol={(col) => {
                  setFilterState((prev) => {
                    const next = { ...prev };
                    delete next[col];
                    return next;
                  });
                }}
                onResetFilters={() => setFilterState({})}
                filteredCount={filteredStudents.length}
                totalCount={pipeline.studentsDeduped.length}
              />
            )}
          </div>

          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-8">
            {showFilters && masterySource === 'cdm' && !cdmValidation.isValid && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded border border-amber/40 bg-amber-soft/30 px-4 py-2.5 text-xs text-ink">
                <div>
                  <span className="font-semibold">{cdmValidation.summary}.</span>{' '}
                  Using observed scoring percentages until DINA is re-run. {cdmValidation.detail}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMasterySource('scoring')}
                    className="font-medium text-ink underline"
                  >
                    Switch to Scoring
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('cdm')}
                    className="font-medium text-accent underline"
                  >
                    Open CDM Studio
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'upload' && (
              <UploadTab
                library={library}
                activeRawId={activeRawEntry?.id ?? null}
                activeFrameworkId={activeFrameworkEntry?.id ?? null}
                pendingXlsxSheets={pendingXlsxSheets}
                pendingUnassigned={pendingUnassigned}
                frameworkCandidates={frameworkCandidates}
                showFrameworkWizard={showFrameworkWizard}
                showRawReconsiderBanner={showRawReconsiderBanner}
                usingResolvedQ={resolvedQ?.sourceLabel ?? null}
                uploadError={uploadError}
                onFilesSelected={handleFilesSelected}
                onLoadSampleData={handleLoadSampleData}
                onSelectActiveRaw={handleSelectActiveRaw}
                onSelectActiveFramework={(id) => {
                  setResolvedQ(null);
                  setActiveFrameworkId(id);
                }}
                onRemoveLibraryItem={handleRemoveLibraryItem}
                onConfirmXlsxSheet={handleConfirmXlsxSheet}
                onAssignUnassigned={handleAssignUnassigned}
                onWizardUseDefaults={() => {
                  setShowFrameworkWizard(false);
                  setActiveTab('cohort');
                }}
                onWizardGoToCompareQ={() => {
                  setShowFrameworkWizard(false);
                  setShowRawReconsiderBanner(false);
                  setCdmSubView('compareq');
                  setActiveTab('cdm');
                }}
                onDismissRawReconsider={() => setShowRawReconsiderBanner(false)}
                onOpenDashboard={() => setActiveTab('cohort')}
              />
            )}

            {activeTab === 'config' && (
              <ConfigWorkspace
                rawHeader={pipeline.rawHeader}
                roleCols={pipeline.roleCols}
                colOverrides={colOverrides}
                onChangeColOverride={(key, col) => setColOverrides((prev) => ({ ...prev, [key]: col }))}
                onResetColOverrides={() => setColOverrides({})}
                framework={pipeline.framework}
                questionOverrides={questionOverrides}
                onChangeQuestionOverride={(idx, col) => setQuestionOverrides((prev) => ({ ...prev, [idx]: col }))}
                onResetQuestionOverrides={() => setQuestionOverrides({})}
                onNavigate={handleSelectTab}
              />
            )}

            {(activeTab === 'cohort' || activeTab === 'schools' || activeTab === 'correlations') && (
              <DashboardTab
                students={filteredStudents}
                totalStudentsUnfiltered={pipeline.studentsDeduped.length}
                roleCols={pipeline.roleCols}
                skillMatrix={activeSkillMatrix}
                tierPercents={tierPercents}
                identifiedQuestions={pipeline.identifiedQuestions}
                masterySource={effectiveMasterySource}
                thresholds={thresholds}
                onUpdateThresholds={(patch) => setThresholds((prev) => ({ ...prev, ...patch }))}
                insights={insights}
                onSaveInsight={(k, ins) => setInsights((prev) => ({ ...prev, [k]: ins }))}
                openSections={openSections}
                onToggleSection={(k, open) => setOpenSections((prev) => ({ ...prev, [k]: open }))}
                onGoToUpload={() => setActiveTab('upload')}
                onOpenBreakdown={(dim) => {
                  setBreakdownDim(dim);
                  setActiveTab(dim === 'category' ? 'categories' : 'demographics');
                }}
                visibleSections={
                  activeTab === 'cohort'
                    ? COHORT_SECTIONS
                    : activeTab === 'schools'
                      ? SCHOOL_SECTIONS
                      : CORRELATION_SECTIONS
                }
                titleOverride={activeNavMeta.label}
                subtitleOverride={activeNavMeta.instruction}
              />
            )}

            {activeTab === 'students' && (
              <StudentsPreview
                students={filteredStudents}
                roleCols={pipeline.roleCols}
                skillMatrix={activeSkillMatrix}
                identifiedQuestions={pipeline.identifiedQuestions}
                masteryThreshold={thresholds.masteryThreshold}
                benchmark={thresholds.benchmark}
                masterySource={masterySource}
                cdmResult={cdmResult}
                cdmValidation={cdmValidation}
                onNavigate={handleSelectTab}
              />
            )}

            {(activeTab === 'categories' || activeTab === 'demographics') && (
              <BreakdownTab
                key={`${activeTab}-${breakdownDim}`}
                initialDimension={activeTab === 'categories' ? 'category' : breakdownDim}
                students={filteredStudents}
                rawHeader={pipeline.rawHeader}
                roleCols={pipeline.roleCols}
                skillMatrix={activeSkillMatrix}
                identifiedQuestions={pipeline.identifiedQuestions}
                masterySource={effectiveMasterySource}
                thresholds={thresholds}
                insights={insights}
                onSaveInsight={(k, ins) => setInsights((prev) => ({ ...prev, [k]: ins }))}
                onGoToUpload={() => setActiveTab('upload')}
                onGoToLog={() => setActiveTab('log')}
              />
            )}

            {activeTab === 'blueprint' && (
              <BlueprintPreview
                identifiedQuestions={pipeline.identifiedQuestions}
                onNavigate={handleSelectTab}
                onOpenCompareQ={() => {
                  setCdmSubView('compareq');
                  setActiveTab('cdm');
                }}
              />
            )}

            {activeTab === 'items' && (
              <ItemQualityPreview
                students={filteredStudents}
                identifiedQuestions={pipeline.identifiedQuestions}
                cdmResult={cdmResult}
                cdmValidation={cdmValidation}
                onNavigate={handleSelectTab}
              />
            )}

            {activeTab === 'log' && (
              <LogTab
                logs={pipeline.logs}
                rawHeader={pipeline.rawHeader}
                roleCols={pipeline.roleCols}
                colOverrides={colOverrides}
                onChangeColOverride={(key, col) => setColOverrides((prev) => ({ ...prev, [key]: col }))}
                onResetColOverrides={() => setColOverrides({})}
                framework={pipeline.framework}
                questionOverrides={questionOverrides}
                onChangeQuestionOverride={(idx, col) => setQuestionOverrides((prev) => ({ ...prev, [idx]: col }))}
                onResetQuestionOverrides={() => setQuestionOverrides({})}
                duplicateGroups={pipeline.duplicateGroupDetails}
                blankUsernameRows={pipeline.blankUsernameRows}
                placeholderUsernameRows={pipeline.placeholderUsernameRows}
                duplicatesRemoved={pipeline.duplicatesRemoved}
              />
            )}

            {activeTab === 'cdm' && (
              <div className="space-y-4">
                <div className="rounded border border-hairline bg-panel-subtle/60 px-4 py-2.5 text-xs text-ink-soft">
                  CDM Model Studio runs under <span className="font-medium text-ink">Test Quality</span>; fitting the DINA model here also generates student-level posterior mastery estimates consumed by <span className="font-medium text-ink">Learner Mastery</span> views.
                </div>
                <CdmTab
                  key={cdmSubView}
                  initialSubView={cdmSubView}
                  rawHeader={pipeline.rawHeader}
                  students={filteredStudents}
                  identifiedQuestions={pipeline.identifiedQuestions}
                  usernameCol={pipeline.roleCols.username}
                  frameworkCandidates={frameworkCandidates}
                  rule={thresholds.cdmBinarizeRule}
                  onChangeRule={(rule) => setThresholds((prev) => ({ ...prev, cdmBinarizeRule: rule }))}
                  masteryThreshold={thresholds.masteryThreshold}
                  cdmContext={cdmContext}
                  cdmValidation={cdmValidation}
                  cdmResult={cdmResult}
                  onSaveCdmResult={(res) => setCdmResult(res)}
                  compareQInfo={compareQInfo}
                  onSaveCompareQInfo={setCompareQInfo}
                  onApplyResolvedQ={(q) => {
                    setResolvedQ(q);
                    setActiveTab('cohort');
                  }}
                  insights={insights}
                  onSaveInsight={(k, ins) => setInsights((prev) => ({ ...prev, [k]: ins }))}
                />
              </div>
            )}

            {activeTab === 'ttest' && (
              <TtestTab
                rawFiles={rawFiles}
                framework={pipeline.framework}
                runs={ttestRuns}
                activeRunId={activeTtestRunId}
                onAddRun={(run) => {
                  setTtestRuns((prev) => [...prev, run]);
                  setActiveTtestRunId(run.id);
                }}
                onRemoveRun={(id) => {
                  setTtestRuns((prev) => prev.filter((r) => r.id !== id));
                  if (activeTtestRunId === id) setActiveTtestRunId(null);
                }}
                onSelectRun={setActiveTtestRunId}
                insights={insights}
                onSaveInsight={(k, ins) => setInsights((prev) => ({ ...prev, [k]: ins }))}
              />
            )}

            {activeTab === 'recommendations' && (
              <RecommendationsTab
                recommendations={recommendations}
                summaries={multiFileSummaries}
                onNavigate={handleRecNavigate}
                onPrintRecommendations={triggerPrintRecs}
              />
            )}

            {activeTab === 'thresholds' && (
              <ThresholdsTab
                thresholds={thresholds}
                onUpdate={(patch) => setThresholds((prev) => ({ ...prev, ...patch }))}
                onReset={() => setThresholds(DEFAULT_THRESHOLDS)}
              />
            )}

            {activeTab === 'about' && <AboutTab />}
          </main>
        </div>
      </div>

      <GuidedTour
        open={tourOpen}
        stepIdx={tourStep}
        onStepChange={setTourStep}
        onClose={() => setTourOpen(false)}
        onNavigateTab={handleSelectTab}
      />

      <PrintReport
        mode={printMode}
        rawLabel={activeRawEntry?.label ?? ''}
        fwLabel={resolvedQ ? resolvedQ.sourceLabel : activeFrameworkEntry?.label ?? ''}
        studentCount={filteredStudents.length}
        identifiedQuestions={pipeline.identifiedQuestions}
        skillMatrix={activeSkillMatrix}
        masterySourceLabel={masterySourceLabel}
        masteryThreshold={thresholds.masteryThreshold}
        benchmark={thresholds.benchmark}
        insights={insights}
        cdmResult={cdmResult}
        cdmValidation={cdmValidation}
        compareQInfo={compareQInfo}
        ttestRuns={ttestRuns}
        printRecs={printRecs}
      />
    </div>
  );
}
