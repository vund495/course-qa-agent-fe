"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SkillRecommendation } from "@/lib/skill-api";
import { FacetedStarIcon } from "./FacetedStarIcon";
import {
  Loader2,
  RefreshCw,
  FileText,
  AlertCircle,
  BookOpen,
  Award,
  CheckCircle2,
} from "lucide-react";

interface SkillRecommendationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  recommendations: SkillRecommendation[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onToggleStar: (skillId: string) => Promise<void>;
  onAcceptAll: () => Promise<void>;
  acceptingAll?: boolean;
}

function getLevelBadgeStyle(levelIndex: number): string {
  switch (levelIndex) {
    case 1:
      return "bg-sky-50 text-sky-700 border-sky-200";
    case 2:
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case 3:
      return "bg-amber-50 text-amber-700 border-amber-200";
    case 4:
    default:
      return "bg-purple-50 text-purple-700 border-purple-200";
  }
}

export function SkillRecommendationsModal({
  isOpen,
  onClose,
  recommendations,
  loading,
  error,
  onRefresh,
  onToggleStar,
  onAcceptAll,
  acceptingAll = false,
}: SkillRecommendationsModalProps) {
  const [actionLoadingId, setActionLoadingId] = React.useState<string | null>(null);
  const [selectedUnitFilter, setSelectedUnitFilter] = React.useState<number | "ALL">("ALL");

  const handleAction = async (skillId: string) => {
    try {
      setActionLoadingId(skillId);
      await onToggleStar(skillId);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Distinct syllabus units available among current unassigned recommendations
  const availableUnits = React.useMemo(() => {
    const map = new Map<number, string>();
    recommendations.forEach((r) => {
      if (r.target_unit_number !== undefined && r.target_unit_number !== null) {
        map.set(r.target_unit_number, r.target_unit_title || `Unit ${r.target_unit_number}`);
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([num, title]) => ({ num, title }));
  }, [recommendations]);

  // Filter recommendations by selected syllabus unit tab
  const displayedRecs = React.useMemo(() => {
    if (selectedUnitFilter === "ALL") return recommendations;
    return recommendations.filter((r) => r.target_unit_number === selectedUnitFilter);
  }, [recommendations, selectedUnitFilter]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[88vh] flex flex-col p-6">
        <DialogHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-center shadow-xs">
                <FacetedStarIcon active size={20} />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>Syllabus Unit Skill Progression</span>
                  <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                    Unit Aligned
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Available competencies matched to course syllabus units, outlining the target proficiency level achieved upon unit completion.
                </DialogDescription>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={loading}
              className="text-xs flex items-center gap-1.5 h-8 px-2.5 text-slate-600 hover:text-slate-900"
              title="Refresh recommendations"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>

          {/* Unit Filter Tabs */}
          {!loading && availableUnits.length > 0 && (
            <div className="flex items-center gap-1.5 pt-3 overflow-x-auto text-xs">
              <button
                type="button"
                onClick={() => setSelectedUnitFilter("ALL")}
                className={`px-3 py-1.5 rounded-lg transition-all shrink-0 ${
                  selectedUnitFilter === "ALL"
                    ? "bg-slate-900 text-white font-semibold shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900 font-medium"
                }`}
              >
                All Units ({recommendations.length})
              </button>
              {availableUnits.map((u) => {
                const count = recommendations.filter((r) => r.target_unit_number === u.num).length;
                return (
                  <button
                    key={u.num}
                    type="button"
                    onClick={() => setSelectedUnitFilter(u.num)}
                    className={`px-3 py-1.5 rounded-lg transition-all shrink-0 flex items-center gap-1.5 ${
                      selectedUnitFilter === u.num
                        ? "bg-blue-600 text-white font-semibold shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:text-slate-900 font-medium"
                    }`}
                  >
                    <span>Unit {u.num}</span>
                    <span className="text-[10px] opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>
          )}
        </DialogHeader>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto py-3 pr-1 space-y-3">
          {loading ? (
            <div className="py-16 text-center flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-800">
                  Correlating syllabus units with competency progression...
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  Analyzing unit learning outcomes and mapping step-by-step skill mastery levels.
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-rose-900">Failed to load recommendations</p>
                <p>{error}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRefresh}
                  className="mt-2 text-xs bg-white text-rose-700 border-rose-300 hover:bg-rose-50"
                >
                  Try Again
                </Button>
              </div>
            </div>
          ) : displayedRecs.length === 0 ? (
            <div className="py-14 text-center px-4">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900 mb-1">
                {recommendations.length === 0
                  ? "All Recommended Competencies Added"
                  : "All Skills Added for This Unit"}
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {recommendations.length === 0
                  ? "All syllabus-aligned competencies have been added to this class. You can manage them directly in the class skills table."
                  : "No pending recommendations for this unit. Switch to 'All Units' to explore other topics."}
              </p>
            </div>
          ) : (
            displayedRecs.map((rec) => {
              const isActioning = actionLoadingId === rec.skill_id;
              const lvlIndex = rec.target_level_index || 1;
              const lvlBadgeStyle = getLevelBadgeStyle(lvlIndex);

              return (
                <div
                  key={rec.skill_id}
                  className="p-4 rounded-xl border bg-white border-slate-200 hover:border-slate-300 shadow-xs transition-all"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    {/* Left: Skill Details & Unit Mapping */}
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {rec.display_id && (
                          <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                            #{rec.display_id}
                          </span>
                        )}
                        <h4 className="text-sm font-bold text-slate-900 truncate">
                          {rec.skill_name}
                        </h4>
                      </div>

                      {/* Domain / Family / Classification */}
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 flex-wrap">
                        {rec.domain && <span>{rec.domain}</span>}
                        {rec.domain && rec.skill_family && <span>&bull;</span>}
                        {rec.skill_family && <span>{rec.skill_family}</span>}
                        {rec.category && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            {rec.category}
                          </span>
                        )}
                      </div>

                      {/* Milestone & Progression Outcome */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center gap-2 text-xs text-slate-800 bg-sky-50/70 border border-sky-100 p-2 rounded-lg">
                          <Award className="w-4 h-4 text-sky-600 shrink-0" />
                          <div>
                            <span className="font-semibold text-slate-900">Learning Milestone: </span>
                            <span>{rec.level_progression || `Targeting ${rec.target_level_title || "Level 1"}.`}</span>
                          </div>
                        </div>

                        {rec.matched_document && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] bg-slate-100/80 text-slate-700 border border-slate-200">
                            <FileText className="w-3 h-3 text-slate-500" />
                            <span className="font-medium">Document Source:</span>
                            <span className="truncate max-w-md">{rec.matched_document}</span>
                          </div>
                        )}

                        <p className="text-xs text-slate-600 leading-relaxed bg-slate-50/70 p-2 rounded-lg border border-slate-100">
                          <span className="font-semibold text-slate-700">Curriculum Scope: </span>
                          {rec.reason}
                        </p>
                      </div>
                    </div>

                    {/* Right: Unit Destination, Target Level & Action */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2.5 shrink-0">
                      {/* Target Unit Badge */}
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300 shadow-2xs">
                        <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                        <span>{rec.target_unit_title || `Unit ${rec.target_unit_number || 1}`}</span>
                      </span>

                      {/* Target Level Badge */}
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${lvlBadgeStyle}`}>
                        <span>{rec.target_level_title || "Level 1: Basic"}</span>
                      </span>

                      {/* Action Button: Add as Core */}
                      <Button
                        size="sm"
                        disabled={isActioning}
                        onClick={() => handleAction(rec.skill_id)}
                        className="text-xs h-8 px-3 transition-colors mt-1 bg-slate-900 hover:bg-black text-white shadow-xs"
                      >
                        {isActioning ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <span className="flex items-center gap-1.5">
                            <FacetedStarIcon active size={14} />
                            <span>Add as Core</span>
                          </span>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <DialogFooter className="mt-2 pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {recommendations.length > 0 ? (
              <span>
                <strong>{recommendations.length}</strong> new competencies available to add
              </span>
            ) : (
              <span className="text-emerald-700 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                All syllabus recommendations added
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs"
            >
              Close
            </Button>
            {recommendations.length > 0 && (
              <Button
                size="sm"
                disabled={acceptingAll || loading}
                onClick={onAcceptAll}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs px-3.5 flex items-center gap-1.5 shadow-xs"
              >
                {acceptingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FacetedStarIcon active size={14} />
                )}
                <span>Mark All as Core ({recommendations.length})</span>
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
