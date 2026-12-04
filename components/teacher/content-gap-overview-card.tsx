"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Search,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import {
  contentGapApi,
  type ContentGapDashboardResponse,
  type ContentGapUnitMetric,
  type GapTicketRef,
  type SynthesizedGapIssue,
} from "@/lib/content-gap-api";
import { listTickets, type TicketInboxItem } from "@/features/tickets/api";
import { AppSelect, type AppSelectOption } from "@/components/ui/app-select";

// --- TYPES ---

export type ContentGapDays = 7 | 30 | 90;

const GAP_WINDOWS: { days: ContentGapDays; label: string }[] = [
  { days: 7, label: "7d" },
  { days: 30, label: "30d" },
  { days: 90, label: "90d" },
];

export type PriorityLevel = "High" | "Medium" | "Low" | "Info";
export type IssueStatus = "Needs Review" | "Missing Material" | "Covered" | "Resolved" | "Optional" | "Enrichment";
export type IssueCategoryType = "materials" | "exercises" | "theory" | "debugging" | "telemetry" | "enrichment" | "others";

export interface ContentIssueRecord {
  id: string;
  issue: string;
  sampleQuestion?: string;
  sampleQuestions?: string[];
  unit: string;
  unitTitle?: string;
  category: string;
  categoryKey: IssueCategoryType;
  priority: PriorityLevel;
  priorityReason: string;
  totalQuestions: number;
  webQuestions: number;
  openTickets: number;
  resolvedTickets: number;
  totalTickets: number;
  suggestedAction: string;
  resolutionSteps?: string[];
  status: IssueStatus;
  timeframe: "30d" | "7d" | "90d" | "semester";
  course: string;
  materialSet: "all" | "lecture" | "lab" | "policies";
  ticketCount?: number;
  studentCount?: number;
  ticketIds?: string[];
  ticketItems?: GapTicketRef[];
  isWebSearchGap?: boolean;
  webQueryCount?: number;
}

function materialSetForCategory(categoryKey: IssueCategoryType): "lecture" | "lab" | "policies" {
  if (categoryKey === "exercises" || categoryKey === "debugging") return "lab";
  if (categoryKey === "others") return "policies";
  return "lecture";
}

const PRIORITY_OPTIONS: AppSelectOption[] = [
  { value: "all", label: "All Priorities" },
  { value: "High", label: "High" },
  { value: "Medium", label: "Medium" },
  { value: "Low", label: "Low" },
  { value: "Info", label: "Info" },
];

export const PREDEFINED_CATEGORIES: {
  key: IssueCategoryType;
  label: string;
  chartColor: string;
}[] = [
  { key: "materials", label: "Lecture Notes", chartColor: "#3B82F6" },
  { key: "exercises", label: "Code & Practice", chartColor: "#10B981" },
  { key: "theory", label: "Theory & Concepts", chartColor: "#8B5CF6" },
  { key: "debugging", label: "Errors & Debugging", chartColor: "#F59E0B" },
  { key: "telemetry", label: "Web Search Telemetry", chartColor: "#6366F1" },
  { key: "enrichment", label: "Extended Knowledge", chartColor: "#06B6D4" },
  { key: "others", label: "Others", chartColor: "#64748B" },
];

// Only filter pure greetings or single-word test pings (whole-string anchored so
// valid course questions containing "python" or substrings like "hi" are kept).
const TRIVIAL_INQUIRY_RE =
  /^\s*(?:hi|hello|hey|yo|alo|xin\s*ch[aà]o|xxin\s*chao|ch[aà]o(?:\s+(?:b[aạ]n|th[aầ]y|c[oô]))?|test(?:ing)?|ping|ok(?:ay)?|thanks?|thank\s+you|c[aả]m\s*[oơ]n|bye|goodbye)[!?.~\s]*$/i;

export function isTrivialOrOffTopicChat(text: string): boolean {
  const cleaned = (text || "").trim();
  if (cleaned.length < 4) return true;
  return TRIVIAL_INQUIRY_RE.test(cleaned);
}

function categoryMetaFor(rawCategory?: string | null): { key: IssueCategoryType; label: string } {
  if (rawCategory) {
    const normalized = rawCategory.trim().toLowerCase();
    const matched = PREDEFINED_CATEGORIES.find(
      (c) =>
        c.key.toLowerCase() === normalized ||
        c.label.toLowerCase() === normalized ||
        (normalized === "lecture notes & materials" && c.key === "materials"),
    );
    if (matched) return { key: matched.key, label: matched.label };
  }
  return { key: "others", label: "Others" };
}

function mapSynthesizedIssue(
  item: SynthesizedGapIssue,
  courseName: string,
): ContentIssueRecord {
  const isWeb = item.source === "web_search";
  const catMeta = categoryMetaFor(item.category_key || item.category_label);
  const ticketCount = isWeb ? 0 : Math.max(1, item.ticket_count || item.ticket_ids?.length || 1);
  const webCount = isWeb ? Math.max(1, item.web_query_count || 1) : Math.max(0, item.web_query_count || 0);

  const resolvedCategoryKey = item.category_key || catMeta.key;

  return {
    id: item.id,
    issue: item.issue_title,
    sampleQuestion: item.sample_question ?? undefined,
    sampleQuestions: item.sample_questions?.length
      ? item.sample_questions
      : item.sample_question
        ? [item.sample_question]
        : [],
    unit: item.unit_label || "General",
    unitTitle: item.unit_title ?? undefined,
    category: item.category_label || catMeta.label,
    categoryKey: resolvedCategoryKey,
    priority: item.priority,
    priorityReason: item.priority_reason,
    totalQuestions: isWeb ? webCount : ticketCount + webCount,
    webQuestions: webCount,
    openTickets: ticketCount,
    resolvedTickets: 0,
    totalTickets: ticketCount,
    suggestedAction: item.proposed_resolution,
    resolutionSteps:
      item.resolution_steps && item.resolution_steps.length > 0
        ? item.resolution_steps
        : [item.proposed_resolution],
    status: "Needs Review",
    timeframe: "30d",
    course: courseName,
    materialSet: materialSetForCategory(resolvedCategoryKey),
    ticketCount: isWeb ? undefined : ticketCount,
    studentCount: Math.max(1, item.student_count || 1),
    ticketIds: item.ticket_ids,
    ticketItems: item.ticket_items ?? [],
    isWebSearchGap: isWeb,
    webQueryCount: webCount > 0 ? webCount : undefined,
  };
}

function buildFallbackTicketRecords(
  tickets: TicketInboxItem[],
  courseName: string,
): ContentIssueRecord[] {
  return tickets
    .filter((t) => t.status !== "RESOLVED" && t.status !== "EXPIRED" && !isTrivialOrOffTopicChat(t.question))
    .map((t) => {
      const cat = categoryMetaFor(t.category);
      const unitMatch = t.question.match(/\bunit\s*#?\s*(\d{1,2})\b/i);
      const unitLabel = unitMatch ? `Unit ${unitMatch[1]}` : "General";
      const cleanTitle = t.question.trim().replace(/\s+/g, " ").slice(0, 110);
      const priority: PriorityLevel =
        cat.key === "enrichment"
          ? "Info"
          : cat.key === "debugging" || cat.key === "materials"
            ? "High"
            : cat.key === "exercises" || cat.key === "theory"
              ? "Medium"
              : "Low";

      return {
        id: t.id,
        issue: cleanTitle,
        sampleQuestion: t.question,
        sampleQuestions: [t.question],
        unit: unitLabel,
        category: cat.label,
        categoryKey: cat.key,
        priority,
        priorityReason: `Ticket #${t.id.slice(0, 8)} • ${t.student_name || "Student"} (${t.status}).`,
        totalQuestions: 1,
        webQuestions: 0,
        openTickets: 1,
        resolvedTickets: 0,
        totalTickets: 1,
        suggestedAction: `Review and update ${unitLabel} materials to address this ${cat.label.toLowerCase()} inquiry.`,
        status: "Needs Review",
        timeframe: "30d",
        course: courseName,
        materialSet: materialSetForCategory(cat.key),
        ticketCount: 1,
        studentCount: 1,
        ticketIds: [t.id],
        ticketItems: [
          {
            id: t.id,
            question: t.question,
            student_name: t.student_name || "Student",
            status: t.status,
          },
        ],
      };
    });
}

interface ContentGapOverviewCardProps {
  classId?: string;
  courseName?: string;
  days?: ContentGapDays;
  onDaysChange?: (days: ContentGapDays) => void;
  hideTimeRange?: boolean;
}

export function ContentGapOverviewCard({
  classId,
  courseName,
  days: controlledDays,
  onDaysChange,
  hideTimeRange = false,
}: ContentGapOverviewCardProps) {
  const currentCourseName = courseName || "Course Curriculum & Learning Materials";
  const [internalDays, setInternalDays] = React.useState<ContentGapDays>(30);
  const activeDays = controlledDays ?? internalDays;
  const setActiveDays = React.useCallback(
    (next: ContentGapDays) => {
      if (onDaysChange) {
        onDaysChange(next);
      } else {
        setInternalDays(next);
      }
    },
    [onDaysChange],
  );

  // --- LIVE BACKEND DATA STATE ---
  const [issuesData, setIssuesData] = React.useState<ContentIssueRecord[]>([]);
  const [unitMetrics, setUnitMetrics] = React.useState<ContentGapUnitMetric[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);
  const [, setLoadError] = React.useState<string | null>(null);
  const [expandedRowIds, setExpandedRowIds] = React.useState<Set<string>>(() => new Set());

  const toggleRowExpanded = React.useCallback((rowId: string) => {
    setExpandedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) {
        next.delete(rowId);
      } else {
        next.add(rowId);
      }
      return next;
    });
  }, []);

  // --- INTERACTION STATE (Chart click filters table) ---
  const [chartSelectedUnit, setChartSelectedUnit] = React.useState<string | null>(null);
  const [chartSelectedCategory, setChartSelectedCategory] = React.useState<string | null>(null);

  // --- C. TABLE TOOLBAR FILTERS ---
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [tableUnitFilter, setTableUnitFilter] = React.useState<string>("all");
  const [tableCategoryFilter, setTableCategoryFilter] = React.useState<string>("all");
  const [priorityFilter, setPriorityFilter] = React.useState<"all" | PriorityLevel>("all");

  // --- PAGINATION STATE (Flat table pagination) ---
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const PAGE_SIZE = 8;

  // --- FETCH REAL DATA FROM BACKEND ---
  const fetchLiveGaps = React.useCallback(
    async (forceRefresh = false) => {
      if (!classId) return;
      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        let sessionRes: ContentGapDashboardResponse | null = null;
        try {
          sessionRes = forceRefresh
            ? await contentGapApi.refreshContentGaps(classId, activeDays)
            : await contentGapApi.getContentGaps(classId, activeDays);
        } catch (sErr) {
          console.warn("[ContentGap] Failed to fetch content gap dashboard:", sErr);
        }

        if (sessionRes && Array.isArray(sessionRes.unit_metrics)) {
          setUnitMetrics(sessionRes.unit_metrics);
        } else {
          setUnitMetrics([]);
        }

        if (sessionRes && Array.isArray(sessionRes.issues)) {
          setIssuesData(
            sessionRes.issues.map((item) => mapSynthesizedIssue(item, currentCourseName)),
          );
        } else {
          // Graceful fallback if talking to an older backend without synthesized issues
          try {
            const ticketRes = await listTickets({ class_id: classId, page_size: 100 });
            setIssuesData(buildFallbackTicketRecords(ticketRes.items || [], currentCourseName));
          } catch (tErr) {
            console.warn("[ContentGap] listTickets API fallback failed:", tErr);
            setIssuesData([]);
          }
        }
      } catch (err) {
        console.error("[ContentGap] Failed to fetch real data:", err);
        setLoadError(err instanceof Error ? err.message : "Failed to load real data");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [classId, currentCourseName, activeDays],
  );

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    void fetchLiveGaps(false);
  }, [fetchLiveGaps]);

  // Reset granular chart/table selections whenever navigating to a different class
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- class navigation reset
    setChartSelectedUnit(null);
    setChartSelectedCategory(null);
    setTableUnitFilter("all");
    setTableCategoryFilter("all");
    setSearchQuery("");
    setCurrentPage(1);
  }, [classId]);

  // Reset pagination to page 1 whenever filters change
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pagination reset on filter change
    setCurrentPage(1);
  }, [
    searchQuery,
    tableUnitFilter,
    tableCategoryFilter,
    priorityFilter,
    chartSelectedUnit,
    chartSelectedCategory,
  ]);

  // --- BASE DATASET ---
  const baseData = issuesData;

  // --- DYNAMIC UNIT OPTIONS FOR TABLE FILTER ---
  const unitOptions: AppSelectOption[] = React.useMemo(() => {
    const seen = new Map<string, string>();
    unitMetrics.forEach((m) => {
      const display =
        m.unit_title && m.unit_title !== m.unit_label && m.unit_label !== "General"
          ? `${m.unit_label}: ${m.unit_title}`
          : m.unit_label;
      seen.set(m.unit_label, display);
    });
    issuesData.forEach((item) => {
      if (!seen.has(item.unit)) {
        const display =
          item.unitTitle && item.unitTitle !== item.unit && item.unit !== "General"
            ? `${item.unit}: ${item.unitTitle}`
            : item.unit;
        seen.set(item.unit, display);
      }
    });
    return [
      { value: "all", label: "All Units" },
      ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [unitMetrics, issuesData]);

  // --- CHART 1 (LEFT): INQUIRIES GROUPED BY REAL SYLLABUS UNIT ---
  const chartLeftUnitData = React.useMemo(() => {
    const units = unitMetrics.map((m) => ({
      unit: m.unit_label,
      unitTitle: m.unit_title,
      total: m.total_queries,
      internalCount: m.material_answers,
      webCount: m.web_fallbacks,
      issueCount: m.total_queries,
    }));

    const maxRaw =
      units.length > 0
        ? Math.max(...units.map((u) => Math.max(u.internalCount, u.webCount, u.total)))
        : 4;

    let step = 5;
    let yMax = 15;

    if (maxRaw <= 4) {
      step = 1;
      yMax = Math.max(4, maxRaw + 1);
    } else if (maxRaw <= 8) {
      step = 2;
      yMax = Math.max(6, Math.ceil(maxRaw / 2) * 2);
    } else if (maxRaw <= 20) {
      step = 5;
      yMax = Math.max(10, Math.ceil(maxRaw / 5) * 5);
    } else if (maxRaw <= 50) {
      step = 10;
      yMax = Math.ceil(maxRaw / 10) * 10;
    } else {
      step = 20;
      yMax = Math.ceil(maxRaw / 20) * 20;
    }

    const yTicks: number[] = [];
    for (let val = yMax; val >= 0; val -= step) {
      yTicks.push(val);
    }

    return { units, yMax, yTicks };
  }, [unitMetrics]);

  // --- CHART 2 (RIGHT): DYNAMIC PIE CHART OF REMAINING ISSUES / OPEN TICKETS ---
  const chartRightPieData = React.useMemo(() => {
    const catMap = new Map<
      string,
      {
        category: string;
        categoryKey: IssueCategoryType;
        openTickets: number;
        openIssues: number;
        totalTickets: number;
        color: string;
      }
    >();

    PREDEFINED_CATEGORIES.forEach((p) => {
      catMap.set(p.label, {
        category: p.label,
        categoryKey: p.key,
        openTickets: 0,
        openIssues: 0,
        totalTickets: 0,
        color: p.chartColor,
      });
    });

    baseData.forEach((item) => {
      const existing = catMap.get(item.category);
      if (!existing) return;
      if (item.openTickets > 0 && item.status !== "Resolved") {
        existing.openTickets += item.openTickets;
        existing.openIssues += 1;
      }
      existing.totalTickets += item.totalTickets;
    });

    // Filter only categories that have REMAINING open tickets / issues
    const activeSlices = Array.from(catMap.values()).filter((c) => c.openTickets > 0);
    const totalOpenTickets = activeSlices.reduce((acc, c) => acc + c.openTickets, 0);
    const totalOpenIssues = activeSlices.reduce((acc, c) => acc + c.openIssues, 0);

    const R = 38;
    const circumference = 2 * Math.PI * R;
    let accumulatedOffset = 0;

    const slices = activeSlices.map((item) => {
      const percentage = totalOpenTickets > 0 ? (item.openTickets / totalOpenTickets) * 100 : 0;
      const strokeDash = (percentage / 100) * circumference;
      const currentOffset = accumulatedOffset;
      accumulatedOffset += strokeDash;

      return {
        ...item,
        percentage: Math.round(percentage),
        strokeDash,
        offset: currentOffset,
      };
    });

    return {
      slices,
      totalOpenTickets,
      totalOpenIssues,
      circumference,
      R,
    };
  }, [baseData]);

  // --- FILTERED DATA ---
  const filteredData = React.useMemo(() => {
    return baseData.filter((item) => {
      if (chartSelectedUnit && item.unit !== chartSelectedUnit) return false;
      if (chartSelectedCategory && item.category !== chartSelectedCategory) return false;

      if (tableUnitFilter !== "all" && item.unit !== tableUnitFilter) return false;
      if (tableCategoryFilter !== "all" && item.category !== tableCategoryFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchIssue = item.issue.toLowerCase().includes(query);
        const matchQuery = item.sampleQuestion ? item.sampleQuestion.toLowerCase().includes(query) : false;
        const matchCategory = item.category.toLowerCase().includes(query);
        const matchUnit =
          item.unit.toLowerCase().includes(query) ||
          (item.unitTitle ? item.unitTitle.toLowerCase().includes(query) : false);
        const matchAction = item.suggestedAction.toLowerCase().includes(query);
        if (!matchIssue && !matchQuery && !matchCategory && !matchUnit && !matchAction) return false;
      }

      return true;
    });
  }, [
    baseData,
    chartSelectedUnit,
    chartSelectedCategory,
    tableUnitFilter,
    tableCategoryFilter,
    priorityFilter,
    searchQuery,
  ]);

  // --- SORTED & PAGINATED ISSUES ---
  const sortedIssues = React.useMemo(() => {
    const PRIORITY_ORDER: Record<PriorityLevel, number> = {
      High: 1,
      Medium: 2,
      Low: 3,
      Info: 4,
    };

    return [...filteredData].sort((a, b) => {
      const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (pDiff !== 0) return pDiff;
      const aCount = (a.ticketCount ?? 0) + (a.webQueryCount ?? 0) || 1;
      const bCount = (b.ticketCount ?? 0) + (b.webQueryCount ?? 0) || 1;
      if (bCount !== aCount) return bCount - aCount;
      return a.unit.localeCompare(b.unit);
    });
  }, [filteredData]);

  const totalPages = Math.max(1, Math.ceil(sortedIssues.length / PAGE_SIZE));
  const paginatedIssues = React.useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return sortedIssues.slice(start, start + PAGE_SIZE);
  }, [sortedIssues, currentPage, PAGE_SIZE]);

  const getPriorityTextColor = (priority: PriorityLevel) => {
    if (priority === "High") return "text-rose-600 font-bold";
    if (priority === "Medium") return "text-amber-600 font-semibold";
    if (priority === "Low") return "text-emerald-600 font-medium";
    return "text-cyan-600 font-normal";
  };

  const getCategoryColor = (category: string) => {
    const found = PREDEFINED_CATEGORIES.find((c) => c.label === category);
    return found?.chartColor ?? "#64748B";
  };

  const categoryOptions: AppSelectOption[] = React.useMemo(
    () => [
      { value: "all", label: "All Categories" },
      ...PREDEFINED_CATEGORIES.map((c) => ({ value: c.label, label: c.label })),
    ],
    [],
  );

  // Loading skeleton
  if (isLoading && issuesData.length === 0 && unitMetrics.length === 0) {
    return (
      <div className="w-full space-y-6">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xs animate-pulse space-y-3">
          <div className="h-6 w-48 bg-slate-200 rounded" />
          <div className="h-4 w-72 bg-slate-100 rounded" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-64 rounded-2xl border border-[#E5E7EB] bg-white p-5 animate-pulse" />
          <div className="h-64 rounded-2xl border border-[#E5E7EB] bg-white p-5 animate-pulse" />
        </div>
        <div className="h-80 rounded-2xl border border-[#E5E7EB] bg-white p-5 animate-pulse" />
      </div>
    );
  }

  const hasActiveCrossFilters = Boolean(chartSelectedUnit || chartSelectedCategory);

  return (
    <div className="w-full space-y-6 text-[#111827]">
      {/* ========================================================================= */}
      {/* A. HEADER & GLOBAL FILTERS                                                */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Content Gap & Learning Needs Analysis</h2>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              Review student inquiry distribution across syllabus units and actionable content gap resolutions.
            </p>
          </div>

          {/* Global Filter Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {!hideTimeRange && (
              <div
                role="group"
                aria-label="Content gap time range"
                className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white"
              >
                {GAP_WINDOWS.map((option) => (
                  <button
                    key={option.days}
                    type="button"
                    aria-pressed={activeDays === option.days}
                    onClick={() => setActiveDays(option.days)}
                    className={`px-2.5 py-1.5 text-[12px] transition-colors ${
                      activeDays === option.days
                        ? "bg-[#111111] font-semibold text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => void fetchLiveGaps(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors disabled:opacity-50"
              title={`Re-analyze student chats (last ${activeDays} days) and active tickets`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>{isRefreshing ? "Analyzing..." : "Refresh"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* B. TWO CHARTS: INQUIRIES BY UNIT & DYNAMIC REMAINING ISSUES PIE CHART     */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* --- CHART 1 (LEFT): MATERIAL COVERAGE & CONTENT GAPS BY UNIT --- */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Unit Material Coverage & Content Gaps</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Identify which syllabus units lack learning material &bull; Covered in Materials vs. Missing Coverage (Web Fallback)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/60">
              <span className="flex items-center gap-1.5" title="Student questions successfully answered by uploaded course materials">
                <span className="inline-block w-3.5 h-3.5 rounded-xs bg-blue-200 border border-blue-300" />
                Covered in Materials
              </span>
              <span className="flex items-center gap-1.5" title="Information gap: student questions requiring external web search due to missing coverage">
                <span className="inline-block w-3.5 h-3.5 rounded-xs bg-blue-600" />
                Missing Coverage (Web Fallback)
              </span>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col justify-between">
            {chartLeftUnitData.units.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-400">
                No syllabus or inquiry data available for this class yet.
              </div>
            ) : (
              <div>
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 pl-12 flex items-center justify-between pr-4">
                  <span>Inquiries</span>
                  <span className="text-[11px] font-normal text-slate-400 italic">
                    Click a unit to filter table
                  </span>
                </div>

                <div className="flex">
                  {/* Y-Axis */}
                  <div className="w-12 shrink-0 flex flex-col justify-between items-end pr-2.5 h-[230px] select-none py-0">
                    {chartLeftUnitData.yTicks.map((tick) => (
                      <span key={tick} className="text-xs font-semibold text-slate-500 tabular-nums leading-none">
                        {tick}
                      </span>
                    ))}
                  </div>

                  {/* Plot Area */}
                  <div className="relative flex-1 h-[230px] border-l-2 border-b-2 border-slate-300">
                    <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                      {chartLeftUnitData.yTicks.map((tick, idx) => (
                        <div
                          key={idx}
                          className={`w-full ${idx === chartLeftUnitData.yTicks.length - 1 ? "" : "border-b border-slate-100"}`}
                        />
                      ))}
                    </div>

                    <div className="relative h-full flex items-end justify-around px-2 z-10">
                      {chartLeftUnitData.units.map((u) => {
                        const isSelected = chartSelectedUnit === u.unit;
                        const internalPct =
                          u.internalCount === 0
                            ? 0
                            : Math.max(6, Math.round((u.internalCount / chartLeftUnitData.yMax) * 100));
                        const webPct =
                          u.webCount === 0
                            ? 0
                            : Math.max(6, Math.round((u.webCount / chartLeftUnitData.yMax) * 100));
                        const unitFullLabel =
                          u.unitTitle && u.unitTitle !== u.unit ? `${u.unit} — ${u.unitTitle}` : u.unit;

                        return (
                          <div
                            key={u.unit}
                            onClick={() => {
                              setChartSelectedUnit(isSelected ? null : u.unit);
                            }}
                            className="h-full flex-1 max-w-[110px] flex items-end justify-center gap-1.5 sm:gap-2 group cursor-pointer"
                            title={`${unitFullLabel}: ${u.internalCount} covered in materials, ${u.webCount} missing coverage (${u.total} total inquiries). Click to filter.`}
                          >
                            {/* Bar 1: Covered in Materials */}
                            <div
                              className="h-full flex flex-col justify-end items-center relative"
                              title={`${unitFullLabel}: ${u.internalCount} questions covered by uploaded materials`}
                            >
                              <span className="text-[10px] font-bold text-slate-600 mb-1 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums whitespace-nowrap">
                                {u.internalCount}
                              </span>
                              <div
                                style={{ height: `${internalPct}%` }}
                                className={`w-4 sm:w-5 rounded-t-sm transition-all duration-300 ${
                                  u.internalCount === 0
                                    ? "h-0.5 bg-blue-300/40"
                                    : `bg-blue-200 border border-blue-300 group-hover:bg-blue-300 shadow-2xs ${
                                        isSelected ? "ring-2 ring-blue-400 ring-offset-1" : ""
                                      }`
                                }`}
                              />
                            </div>

                            {/* Bar 2: Missing Coverage / Web Fallback */}
                            <div
                              className="h-full flex flex-col justify-end items-center relative"
                              title={`${unitFullLabel}: ${u.webCount} questions lacking material coverage (web fallback)`}
                            >
                              <span className="text-[10px] font-bold text-blue-700 mb-1 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums whitespace-nowrap">
                                {u.webCount}
                              </span>
                              <div
                                style={{ height: `${webPct}%` }}
                                className={`w-4 sm:w-5 rounded-t-sm transition-all duration-300 ${
                                  u.webCount === 0
                                    ? "h-0.5 bg-blue-600/30"
                                    : `bg-blue-600 group-hover:bg-blue-700 shadow-xs ${
                                        isSelected ? "ring-2 ring-blue-700 ring-offset-1" : ""
                                      }`
                                }`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* X-Axis Labels Row: Real Unit label, syllabus title, and counts */}
                <div className="flex mt-2.5">
                  <div className="w-12 shrink-0" />
                  <div className="flex-1 flex justify-around px-2">
                    {chartLeftUnitData.units.map((u) => {
                      const isSelected = chartSelectedUnit === u.unit;
                      const showSubtitle = Boolean(u.unitTitle && u.unitTitle !== u.unit && u.unit !== "General");
                      return (
                        <div
                          key={u.unit}
                          onClick={() => setChartSelectedUnit(isSelected ? null : u.unit)}
                          className="flex-1 max-w-[110px] text-center cursor-pointer group px-1 min-w-0"
                          title={`${u.unit}${showSubtitle ? `: ${u.unitTitle}` : ""} — ${u.internalCount} covered, ${u.webCount} missing coverage (${u.total} queries)`}
                        >
                          <p
                            className={`text-[12px] font-semibold transition-colors ${
                              isSelected ? "text-blue-700 font-bold" : "text-slate-700 group-hover:text-blue-600"
                            }`}
                          >
                            {u.unit}
                          </p>
                          {showSubtitle && (
                            <p className="text-[10px] text-slate-500 truncate mt-0.5 font-medium">
                              {u.unitTitle}
                            </p>
                          )}
                          <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums leading-tight">
                            {u.webCount > 0 ? (
                              <span className="text-blue-700 font-bold">
                                {u.webCount} gap{u.webCount === 1 ? "" : "s"}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-medium">0 gaps</span>
                            )}{" "}
                            &bull; {u.total} queries
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* --- CHART 2 (RIGHT): DYNAMIC PIE CHART OF REMAINING ISSUES --- */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-1.5">
                <TicketIcon className="h-4 w-4 text-amber-600" />
                Active Gap Tickets
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Summary of open tickets by category &bull; Dynamically shrinks and clears when resolved
              </p>
            </div>

            {chartSelectedCategory && (
              <button
                type="button"
                onClick={() => setChartSelectedCategory(null)}
                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 transition-colors"
              >
                <span>Clear category filter</span>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="p-6 flex-1 flex flex-col justify-center">
            {chartRightPieData.totalOpenTickets === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center my-auto">
                <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mb-3">
                  <Check className="h-8 w-8 text-emerald-600" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">All issues resolved!</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-[280px]">
                  No outstanding content gaps or open tickets. Pie chart is fully cleared.
                </p>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto">
                {/* Donut Chart SVG */}
                <div className="relative w-44 h-44 sm:w-48 sm:h-48 shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r={chartRightPieData.R}
                      fill="transparent"
                      stroke="#F1F5F9"
                      strokeWidth="14"
                    />

                    {chartRightPieData.slices.map((slice) => {
                      const isSelected = chartSelectedCategory === slice.category;
                      return (
                        <circle
                          key={slice.category}
                          cx="50"
                          cy="50"
                          r={chartRightPieData.R}
                          fill="transparent"
                          stroke={slice.color}
                          strokeWidth={isSelected ? "17" : "14"}
                          strokeDasharray={`${Math.max(
                            1,
                            slice.strokeDash - (chartRightPieData.slices.length > 1 ? 1.5 : 0),
                          )} ${chartRightPieData.circumference}`}
                          strokeDashoffset={-slice.offset}
                          className="transition-all duration-300 cursor-pointer hover:opacity-85"
                          onClick={() => setChartSelectedCategory(isSelected ? null : slice.category)}
                        >
                          <title>{`${slice.category}: ${slice.openTickets} open tickets (${slice.percentage}%). Click to filter.`}</title>
                        </circle>
                      );
                    })}
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none text-center">
                    <span className="text-2xl font-black text-slate-800 leading-none">
                      {chartRightPieData.totalOpenTickets}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 mt-1 uppercase tracking-wider">
                      Open Tickets
                    </span>
                  </div>
                </div>

                {/* Legend & Breakdown List */}
                <div className="flex-1 w-full space-y-2 max-w-xs">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>Remaining Categories</span>
                    <span className="italic font-normal text-[10.5px]">Click to filter</span>
                  </div>

                  {chartRightPieData.slices.map((slice) => {
                    const isSelected = chartSelectedCategory === slice.category;
                    return (
                      <button
                        key={slice.category}
                        type="button"
                        onClick={() => setChartSelectedCategory(isSelected ? null : slice.category)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left transition-all ${
                          isSelected
                            ? "bg-slate-100 border-slate-400 shadow-2xs font-semibold"
                            : "bg-slate-50/70 border-slate-200/80 hover:bg-slate-100 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: slice.color }}
                          />
                          <span className="text-xs text-slate-700 truncate font-medium">
                            {slice.category}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="text-xs font-bold text-slate-800">
                            {slice.openTickets}
                          </span>
                          <span className="text-[10.5px] text-slate-400 w-8 text-right font-medium">
                            {slice.percentage}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* C. TABLE TOOLBAR (Search, Filters, Reset)                                  */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#F1F5F9] space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
              <input
                type="text"
                placeholder="Search gap tickets, student inquiries, resolutions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 text-[13px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all text-[#0F172A] placeholder-[#94A3B8]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              <AppSelect
                size="sm"
                value={tableUnitFilter}
                onValueChange={(v) => setTableUnitFilter(v)}
                options={unitOptions}
                aria-label="Filter by unit"
                triggerClassName="w-[180px]"
              />

              <AppSelect
                size="sm"
                value={tableCategoryFilter}
                onValueChange={(v) => setTableCategoryFilter(v)}
                options={categoryOptions}
                aria-label="Filter by category"
                triggerClassName="w-[170px]"
              />

              <AppSelect
                size="sm"
                value={priorityFilter}
                onValueChange={(v) => setPriorityFilter(v as "all" | PriorityLevel)}
                options={PRIORITY_OPTIONS}
                aria-label="Filter by priority"
                triggerClassName="w-[135px]"
              />

              {(searchQuery ||
                tableUnitFilter !== "all" ||
                tableCategoryFilter !== "all" ||
                priorityFilter !== "all" ||
                hasActiveCrossFilters) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setTableUnitFilter("all");
                    setTableCategoryFilter("all");
                    setPriorityFilter("all");
                    setChartSelectedUnit(null);
                    setChartSelectedCategory(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {hasActiveCrossFilters && (
            <div className="flex items-center gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">
              <span className="font-semibold">Active chart filter:</span>
              {chartSelectedUnit && (
                <span className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-blue-300 font-medium">
                  {chartSelectedUnit}
                  <button type="button" onClick={() => setChartSelectedUnit(null)}>
                    <X className="h-3 w-3 hover:text-blue-900" />
                  </button>
                </span>
              )}
              {chartSelectedCategory && (
                <span className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-blue-300 font-medium">
                  {chartSelectedCategory}
                  <button type="button" onClick={() => setChartSelectedCategory(null)}>
                    <X className="h-3 w-3 hover:text-blue-900" />
                  </button>
                </span>
              )}
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* D. DETAIL TABLE (Distilled English Issues + Tailored Proposed Resolutions) */}
        {/* ========================================================================= */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4 w-[35%]">Gap Ticket & Student Inquiry</th>
                <th className="py-3 px-4 w-[13%]">Unit</th>
                <th className="py-3 px-4 w-[15%]">Category</th>
                <th className="py-3 px-4 w-[9%]">Priority</th>
                <th className="py-3 px-4 w-[28%]">Proposed Resolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {sortedIssues.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#64748B]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-1">
                        <Check className="h-6 w-6 text-emerald-600" />
                      </div>
                      <p className="font-semibold text-slate-800 text-sm">
                        {issuesData.length === 0
                          ? "All content gap tickets resolved!"
                          : "No active issues match the selected filters"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {issuesData.length === 0
                          ? "There are no open tickets or recurring web-search topics above class threshold awaiting action."
                          : "Try adjusting your search query or reset the filters"}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedIssues.map((row) => {
                  const catColor = getCategoryColor(row.category);
                  const priorityTextColor = getPriorityTextColor(row.priority);
                  const unitTooltip =
                    row.unitTitle && row.unitTitle !== row.unit
                      ? `${row.unit}: ${row.unitTitle}`
                      : row.unit;
                  const isExpanded = expandedRowIds.has(row.id);
                  const ticketItems = row.ticketItems ?? [];
                  const hasDrilldown = ticketItems.length > 0 || Boolean(row.priorityReason);
                  const hasMultipleTickets = ticketItems.length > 1 || (row.ticketCount ?? 0) > 1;

                  return (
                    <React.Fragment key={row.id}>
                      <tr className="transition-colors hover:bg-[#F8FAFC]">
                        {/* 1. Distilled English Gap Issue Title + Drill-down Toggle */}
                        <td className="py-3 px-4 align-top">
                          <div className="flex items-start gap-2">
                            {hasDrilldown && (
                              <button
                                type="button"
                                onClick={() => toggleRowExpanded(row.id)}
                                aria-expanded={isExpanded}
                                aria-label={isExpanded ? "Collapse topic details" : "Expand topic details"}
                                title={isExpanded ? "Hide student questions & tickets" : "Show student questions & tickets"}
                                className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <Link
                                href={
                                  row.isWebSearchGap
                                    ? classId
                                      ? `/teacher/class/${classId}/syllabus`
                                      : "/teacher/tickets"
                                    : `/teacher/tickets?ticket_id=${row.id}`
                                }
                                className="font-semibold text-[#0F172A] hover:text-blue-600 transition-colors leading-snug text-[13px] inline-flex items-center gap-1 group/title"
                                title={
                                  row.sampleQuestion
                                    ? `Original inquiry: "${row.sampleQuestion}"`
                                    : row.isWebSearchGap
                                      ? "Open class syllabus to update materials"
                                      : "Open ticket thread in teacher inbox"
                                }
                              >
                                <span>{row.issue}</span>
                                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover/title:text-blue-600 transition-colors shrink-0" />
                              </Link>

                              {row.isWebSearchGap ? (
                                <span
                                  className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0"
                                  title={row.priorityReason}
                                >
                                  {(row.webQueryCount ?? 1) > 1
                                    ? `${row.webQueryCount} web searches`
                                    : "1 web search"}
                                  {` · ${row.studentCount ?? 1} ${(row.studentCount ?? 1) === 1 ? "student" : "students"}`}
                                </span>
                              ) : (
                                <>
                                  {(row.ticketCount ?? 1) > 1 ? (
                                    <span
                                      className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 shrink-0"
                                      title={row.priorityReason}
                                    >
                                      {row.ticketCount} tickets
                                      {(row.studentCount ?? 1) > 1 && !(row.webQueryCount ?? 0)
                                        ? ` · ${row.studentCount} students`
                                        : ""}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                      1 ticket
                                    </span>
                                  )}
                                  {(row.webQueryCount ?? 0) > 0 && (
                                    <span
                                      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0"
                                      title={row.priorityReason || "Related in-scope student web searches consolidated into this topic"}
                                    >
                                      +{row.webQueryCount} web{" "}
                                      {row.webQueryCount === 1 ? "search" : "searches"}
                                      {(row.studentCount ?? 1) > 1 ? ` · ${row.studentCount} students` : ""}
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 2. Real Syllabus Unit */}
                        <td className="py-3 px-4 align-top">
                          <div className="flex flex-col items-start gap-0.5" title={unitTooltip}>
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11.5px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              {row.unit}
                            </span>
                            {row.unitTitle && row.unitTitle !== row.unit && row.unit !== "General" && (
                              <span className="text-[11px] text-slate-500 leading-tight line-clamp-1">
                                {row.unitTitle}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 3. Category */}
                        <td className="py-3 px-4 align-top">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: catColor }}
                            />
                            <span className="text-slate-700 font-medium text-[12.5px]">
                              {row.category}
                            </span>
                          </div>
                        </td>

                        {/* 4. Priority */}
                        <td className="py-3 px-4 align-top">
                          <span
                            title={row.priorityReason}
                            className={`text-[12.5px] ${priorityTextColor}`}
                          >
                            {row.priority}
                          </span>
                        </td>

                        {/* 5. Tailored Proposed Resolution (1 line or structured multi-angle bullets) */}
                        <td className="py-3 px-4 align-top">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              {row.resolutionSteps && row.resolutionSteps.length > 1 ? (
                                <ul className="space-y-1 text-[12px] leading-snug text-slate-700">
                                  {row.resolutionSteps.map((step, sIdx) => {
                                    const colonIdx = step.indexOf(":");
                                    const hasTag = colonIdx > 0 && colonIdx <= 26;
                                    const tag = hasTag ? step.slice(0, colonIdx) : null;
                                    const body = hasTag ? step.slice(colonIdx + 1).trim() : step;
                                    return (
                                      <li key={`${row.id}-step-${sIdx}`} className="flex items-start gap-1.5">
                                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
                                        <span>
                                          {tag && (
                                            <span className="font-semibold text-slate-900">{tag}: </span>
                                          )}
                                          {body}
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              ) : (
                                <span className="text-[12.5px] leading-relaxed font-normal text-slate-700">
                                  {row.resolutionSteps?.[0] || row.suggestedAction}
                                </span>
                              )}
                            </div>
                            {row.isWebSearchGap ? (
                              <Link
                                href={classId ? `/teacher/class/${classId}/syllabus` : "/teacher/tickets"}
                                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 hover:text-indigo-900 rounded-md border border-indigo-200 transition-colors shadow-2xs"
                                title="Open syllabus to update course materials"
                              >
                                <span>Update Material</span>
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            ) : hasMultipleTickets ? (
                              <button
                                type="button"
                                onClick={() => toggleRowExpanded(row.id)}
                                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 hover:text-blue-800 rounded-md border border-blue-200 transition-colors shadow-2xs"
                                title="Expand to view all tickets consolidated in this topic"
                              >
                                <span>
                                  {isExpanded
                                    ? "Hide Tickets"
                                    : `View ${row.ticketCount ?? ticketItems.length} Tickets`}
                                </span>
                                {isExpanded ? (
                                  <ChevronDown className="h-3 w-3" />
                                ) : (
                                  <ChevronRight className="h-3 w-3" />
                                )}
                              </button>
                            ) : (
                              <Link
                                href={`/teacher/tickets?ticket_id=${row.id}`}
                                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 hover:text-blue-800 rounded-md border border-blue-200 transition-colors shadow-2xs"
                                title="Open ticket thread in teacher inbox"
                              >
                                <span>View Ticket</span>
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>

                      {isExpanded && hasDrilldown && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={5} className="px-6 py-4 border-t border-slate-100">
                            <div className="space-y-3 pl-5">
                              {row.priorityReason && (
                                <p className="text-[11.5px] text-slate-600 bg-white border border-slate-200/80 rounded-md px-3 py-1.5">
                                  <span className="font-semibold text-slate-800">Trigger &amp; Rationale: </span>
                                  {row.priorityReason}
                                </p>
                              )}

                              {ticketItems.length > 0 && (
                                <div className="space-y-1.5">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Active Tickets in this Topic ({ticketItems.length})
                                  </p>
                                  <ul className="space-y-1.5">
                                    {ticketItems.map((tk) => (
                                      <li
                                        key={tk.id}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px]"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <span className="font-medium text-slate-800">{tk.question}</span>
                                          <span className="ml-2 text-[11px] text-slate-500">
                                            — {tk.student_name} ({tk.status})
                                          </span>
                                        </div>
                                        <Link
                                          href={`/teacher/tickets?ticket_id=${tk.id}`}
                                          className="shrink-0 inline-flex items-center gap-1 text-[11.5px] font-semibold text-blue-600 hover:text-blue-800"
                                        >
                                          <span>Open Ticket</span>
                                          <ArrowUpRight className="h-3 w-3" />
                                        </Link>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info & Pagination Controls */}
        {sortedIssues.length > 0 && (
          <div className="border-t border-[#F1F5F9] p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#64748B]">
            <div>
              Showing{" "}
              <span className="font-semibold text-[#0F172A]">
                {(currentPage - 1) * PAGE_SIZE + 1}
              </span>
              –
              <span className="font-semibold text-[#0F172A]">
                {Math.min(currentPage * PAGE_SIZE, sortedIssues.length)}
              </span>{" "}
              of <span className="font-semibold text-[#0F172A]">{sortedIssues.length}</span> active
              issues &bull; Sorted by Priority
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 select-none">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>

                {Array.from({ length: totalPages }).map((_, idx) => {
                  const pNum = idx + 1;
                  const isActive = pNum === currentPage;
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setCurrentPage(pNum)}
                      className={`min-w-[28px] h-7 px-2 text-xs font-semibold rounded-md transition-colors ${
                        isActive
                          ? "bg-blue-600 text-white"
                          : "text-slate-700 bg-white border border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
