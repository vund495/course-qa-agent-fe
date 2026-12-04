"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ClipboardCheck,
  AlertCircle,
  LoaderCircle,
  Shuffle,
  Info,
  Layers,
  Folder,
  SlidersHorizontal,
  ChevronDown,
  BrainCircuit,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  quizApi,
  BlueprintAvailabilityResponse,
  QuizGenerateBlueprintRequest,
} from "@/lib/quiz-api";
import { skillApi, Skill, SKILL_DEPTH_LEVELS } from "@/lib/skill-api";

// Question Formats (matching Question Bank)
const QUESTION_FORMAT_CONFIG = [
  {
    type: "SINGLE_CHOICE",
    label: "Single Choice",
    desc: "1 correct answer out of 4 options · Core (~65%)",
  },
  {
    type: "MULTIPLE_CHOICE",
    label: "Multiple Choice",
    desc: "Checkbox format · In-depth analysis (~20%)",
  },
  {
    type: "FILL_IN_BLANK",
    label: "Fill in Blank",
    desc: "Text input · Code / syntax completion (~15%)",
  },
];

const QUESTION_FORMAT_WEIGHTS: Record<string, number> = {
  SINGLE_CHOICE: 0.65,
  MULTIPLE_CHOICE: 0.20,
  FILL_IN_BLANK: 0.15,
};

// Cognitive Bloom Ladder Configuration matching Dreyfus Ceiling Levels
export const BLOOM_LADDER_CONFIG: Record<
  number,
  {
    targetLevelName: string;
    targetLevelTitle: string;
    description: string;
    tiers: {
      levelKey: string;
      levelName: string;
      bloomName: string;
      weight: number;
      percentage: number;
      badgeColor: string;
      color: string;
      borderBg: string;
    }[];
  }
> = {
  0: {
    targetLevelName: "Level 0",
    targetLevelTitle: "No Experience",
    description: "Foundational knowledge only. 100% focused on basic syntax recall, definitions, and terminology.",
    tiers: [
      {
        levelKey: "NO_EXPERIENCE",
        levelName: "Level 0",
        bloomName: "Remember",
        weight: 1.0,
        percentage: 100,
        badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
        color: "text-slate-700",
        borderBg: "border-slate-300 bg-slate-50/60",
      },
    ],
  },
  1: {
    targetLevelName: "Level 1",
    targetLevelTitle: "Basic",
    description: "Guided execution & core comprehension. Scaffolds from recall (40%) to basic concept understanding (60%).",
    tiers: [
      {
        levelKey: "NO_EXPERIENCE",
        levelName: "Level 0",
        bloomName: "Remember",
        weight: 0.4,
        percentage: 40,
        badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
        color: "text-slate-700",
        borderBg: "border-slate-200 bg-slate-50/50",
      },
      {
        levelKey: "BASIC",
        levelName: "Level 1",
        bloomName: "Understand",
        weight: 0.6,
        percentage: 60,
        badgeColor: "bg-sky-100 text-sky-800 border-sky-200",
        color: "text-sky-700",
        borderBg: "border-sky-200 bg-sky-50/50",
      },
    ],
  },
  2: {
    targetLevelName: "Level 2",
    targetLevelTitle: "Intermediate",
    description: "Practical application & standard workflows. Solid balance across recall (20%), understanding (30%), and real problem solving (50%).",
    tiers: [
      {
        levelKey: "NO_EXPERIENCE",
        levelName: "Level 0",
        bloomName: "Remember",
        weight: 0.2,
        percentage: 20,
        badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
        color: "text-slate-700",
        borderBg: "border-slate-200 bg-slate-50/50",
      },
      {
        levelKey: "BASIC",
        levelName: "Level 1",
        bloomName: "Understand",
        weight: 0.3,
        percentage: 30,
        badgeColor: "bg-sky-100 text-sky-800 border-sky-200",
        color: "text-sky-700",
        borderBg: "border-sky-200 bg-sky-50/50",
      },
      {
        levelKey: "INTERMEDIATE",
        levelName: "Level 2",
        bloomName: "Apply",
        weight: 0.5,
        percentage: 50,
        badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
        color: "text-emerald-700",
        borderBg: "border-emerald-200 bg-emerald-50/50",
      },
    ],
  },
  3: {
    targetLevelName: "Level 3",
    targetLevelTitle: "Advanced",
    description: "Complex architecture & analytical debugging. Progresses across recall (15%), understanding (25%), application (30%), to system analysis (30%).",
    tiers: [
      {
        levelKey: "NO_EXPERIENCE",
        levelName: "Level 0",
        bloomName: "Remember",
        weight: 0.15,
        percentage: 15,
        badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
        color: "text-slate-700",
        borderBg: "border-slate-200 bg-slate-50/50",
      },
      {
        levelKey: "BASIC",
        levelName: "Level 1",
        bloomName: "Understand",
        weight: 0.25,
        percentage: 25,
        badgeColor: "bg-sky-100 text-sky-800 border-sky-200",
        color: "text-sky-700",
        borderBg: "border-sky-200 bg-sky-50/50",
      },
      {
        levelKey: "INTERMEDIATE",
        levelName: "Level 2",
        bloomName: "Apply",
        weight: 0.3,
        percentage: 30,
        badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
        color: "text-emerald-700",
        borderBg: "border-emerald-200 bg-emerald-50/50",
      },
      {
        levelKey: "ADVANCED",
        levelName: "Level 3",
        bloomName: "Analyze",
        weight: 0.3,
        percentage: 30,
        badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
        color: "text-amber-700",
        borderBg: "border-amber-200 bg-amber-50/50",
      },
    ],
  },
  4: {
    targetLevelName: "Level 4",
    targetLevelTitle: "Expert",
    description: "Authoritative mastery & evaluation. Covers the complete ladder from recall (10%) to critical architecture evaluation (20%).",
    tiers: [
      {
        levelKey: "NO_EXPERIENCE",
        levelName: "Level 0",
        bloomName: "Remember",
        weight: 0.1,
        percentage: 10,
        badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
        color: "text-slate-700",
        borderBg: "border-slate-200 bg-slate-50/50",
      },
      {
        levelKey: "BASIC",
        levelName: "Level 1",
        bloomName: "Understand",
        weight: 0.2,
        percentage: 20,
        badgeColor: "bg-sky-100 text-sky-800 border-sky-200",
        color: "text-sky-700",
        borderBg: "border-sky-200 bg-sky-50/50",
      },
      {
        levelKey: "INTERMEDIATE",
        levelName: "Level 2",
        bloomName: "Apply",
        weight: 0.25,
        percentage: 25,
        badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
        color: "text-emerald-700",
        borderBg: "border-emerald-200 bg-emerald-50/50",
      },
      {
        levelKey: "ADVANCED",
        levelName: "Level 3",
        bloomName: "Analyze",
        weight: 0.25,
        percentage: 25,
        badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
        color: "text-amber-700",
        borderBg: "border-amber-200 bg-amber-50/50",
      },
      {
        levelKey: "EXPERT",
        levelName: "Level 4",
        bloomName: "Evaluate",
        weight: 0.2,
        percentage: 20,
        badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
        color: "text-purple-700",
        borderBg: "border-purple-200 bg-purple-50/50",
      },
    ],
  },
};

interface QuizBlueprintModalProps {
  open: boolean;
  classId: string;
  onClose: () => void;
}

export function QuizBlueprintModal({ open, classId, onClose }: QuizBlueprintModalProps) {
  const router = useRouter();

  // Data states
  const [skills, setSkills] = React.useState<Skill[]>([]);
  const [availability, setAvailability] = React.useState<BlueprintAvailabilityResponse | null>(null);
  const [loadingData, setLoadingData] = React.useState(false);

  // Section 1: Assessment Title
  const [title, setTitle] = React.useState("");

  // Section 2: Learning Scope Target (Default: All Course Skills as full learning outcome)
  const [skillScope, setSkillScope] = React.useState<"ALL" | "SPECIFIC">("ALL");
  const [specificSkillId, setSpecificSkillId] = React.useState<string>("");

  // Section 3: Target Skill Ceiling Level (0..4)
  const [targetSkillLevel, setTargetSkillLevel] = React.useState<number>(2); // Default to Level 2: Intermediate

  // Section 4: Total Questions & 80/20 Strategy
  const [totalQuestions, setTotalQuestions] = React.useState<number>(40);
  const [isCustomTotal, setIsCustomTotal] = React.useState<boolean>(false);

  // Question Formats & Distribution (Matching Question Bank)
  const [selectedTypes, setSelectedTypes] = React.useState<string[]>([
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "FILL_IN_BLANK",
  ]);
  const [typeCounts, setTypeCounts] = React.useState<Record<string, number>>({
    SINGLE_CHOICE: 26,
    MULTIPLE_CHOICE: 8,
    FILL_IN_BLANK: 6,
  });

  // Advanced Exam Options
  const [autoGenerateMissing, setAutoGenerateMissing] = React.useState(true);
  const [shuffleQuestions, setShuffleQuestions] = React.useState(true);
  const [shuffleOptions, setShuffleOptions] = React.useState(true);
  const [showSolutionsAfterSubmission, setShowSolutionsAfterSubmission] = React.useState(true);

  // Advanced Settings Collapsible
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  // Submission state
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Load skills & availability when dialog opens
  React.useEffect(() => {
    if (!open) return;
    let active = true;

    async function fetchData() {
      try {
        setLoadingData(true);
        setError(null);
        const [loadedSkills, avail] = await Promise.all([
          skillApi.listClassSkills(classId).catch(() => []),
          quizApi.getBlueprintAvailability(classId).catch(() => null),
        ]);
        if (!active) return;
        setSkills(loadedSkills);
        setAvailability(avail);
        if (loadedSkills.length > 0) {
          setSpecificSkillId(loadedSkills[0].id);
        }
        setTitle(
          (prev) =>
            prev ||
            `Assessment Quiz - ${new Date().toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}`,
        );
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load skills or question bank.");
      } finally {
        if (active) setLoadingData(false);
      }
    }

    fetchData();
    return () => {
      active = false;
    };
  }, [open, classId]);

  // Determine active target skill IDs based on scope selection
  const effectiveSkillIds = React.useMemo(() => {
    if (skillScope === "ALL") {
      return skills.map((s) => s.id);
    }
    return specificSkillId ? [specificSkillId] : skills[0] ? [skills[0].id] : [];
  }, [skillScope, specificSkillId, skills]);

  // Active cognitive ladder configuration
  const activeLadder = React.useMemo(() => {
    return BLOOM_LADDER_CONFIG[targetSkillLevel] ?? BLOOM_LADDER_CONFIG[2];
  }, [targetSkillLevel]);

  // Calculate question count per cognitive tier using Largest Remainder apportionment
  const ladderBreakdown = React.useMemo(() => {
    const tiers = activeLadder.tiers;
    if (tiers.length === 0) return [];
    const raw = tiers.map((t) => {
      const exact = totalQuestions * t.weight;
      return {
        ...t,
        floor: Math.floor(exact),
        rem: exact - Math.floor(exact),
      };
    });
    const remCount = totalQuestions - raw.reduce((acc, r) => acc + r.floor, 0);
    const sorted = [...raw].sort((a, b) => b.rem - a.rem);
    const bonusKeys = new Set(sorted.slice(0, remCount).map((s) => s.levelKey));
    return raw.map((r) => ({
      ...r,
      count: r.floor + (bonusKeys.has(r.levelKey) ? 1 : 0),
    }));
  }, [activeLadder, totalQuestions]);

  // Bank counts helper for each level across the effective skills
  const bankCountForLevel = React.useCallback(
    (level: string) => {
      if (!availability) return 0;
      const skillSet = new Set(effectiveSkillIds);
      const targetLvl = level.toUpperCase();
      return availability.cells
        .filter((c) => {
          if (!skillSet.has(c.skill_id)) return false;
          const cDiff = c.difficulty.toUpperCase();
          if (cDiff === targetLvl) return true;
          if (
            (targetLvl === "NO_EXPERIENCE" && (cDiff === "REMEMBER" || cDiff === "NOVICE")) ||
            (targetLvl === "BASIC" && (cDiff === "UNDERSTAND" || cDiff === "BEGINNER")) ||
            (targetLvl === "INTERMEDIATE" && (cDiff === "APPLY" || cDiff === "COMPETENT")) ||
            (targetLvl === "ADVANCED" && (cDiff === "ANALYZE" || cDiff === "PROFICIENT")) ||
            (targetLvl === "EXPERT" && (cDiff === "EXPERT" || cDiff === "MASTER"))
          ) {
            return true;
          }
          return false;
        })
        .reduce((sum, c) => sum + c.available_in_bank, 0);
    },
    [availability, effectiveSkillIds],
  );

  const availableInBankForLadder = React.useMemo(() => {
    return ladderBreakdown.reduce((sum, tier) => sum + bankCountForLevel(tier.levelKey), 0);
  }, [ladderBreakdown, bankCountForLevel]);

  const totalBankAvailable = React.useMemo(() => {
    if (!availability) return 0;
    return availability.total_bank_questions;
  }, [availability]);

  // Distribute question counts using realistic exam weights (65% Single, 20% Multi, 15% Fill)
  const distributeCountAcrossTypes = React.useCallback(
    (total: number, activeTypes: string[]): Record<string, number> => {
      if (activeTypes.length === 0 || total <= 0) return {};
      if (activeTypes.length === 1) {
        return { [activeTypes[0]]: total };
      }

      // Calculate sum of base weights for active types
      const totalWeight = activeTypes.reduce(
        (sum, t) => sum + (QUESTION_FORMAT_WEIGHTS[t] ?? 1 / activeTypes.length),
        0,
      );

      // Largest remainder method (Hamilton-Hare) to guarantee exact integer sum matching total
      const raw = activeTypes.map((t) => {
        const normalizedWeight =
          (QUESTION_FORMAT_WEIGHTS[t] ?? 1 / activeTypes.length) / totalWeight;
        const exact = total * normalizedWeight;
        const floor = Math.floor(exact);
        const remainder = exact - floor;
        return { type: t, floor, remainder };
      });

      const allocatedSum = raw.reduce((sum, r) => sum + r.floor, 0);
      const missing = total - allocatedSum;

      const sortedByRem = [...raw].sort((a, b) => b.remainder - a.remainder);
      const bonusMap: Record<string, number> = {};
      for (let i = 0; i < missing; i++) {
        const targetType = sortedByRem[i].type;
        bonusMap[targetType] = (bonusMap[targetType] || 0) + 1;
      }

      const res: Record<string, number> = {};
      raw.forEach((r) => {
        res[r.type] = r.floor + (bonusMap[r.type] || 0);
      });
      return res;
    },
    [],
  );

  const handleTotalQuestionsChange = (newTotal: number) => {
    setTotalQuestions(newTotal);
    setTypeCounts(distributeCountAcrossTypes(newTotal, selectedTypes));
  };

  const toggleType = (t: string) => {
    let nextTypes: string[];
    if (selectedTypes.includes(t)) {
      if (selectedTypes.length <= 1) {
        return; // Keep at least one format active
      }
      nextTypes = selectedTypes.filter((x) => x !== t);
    } else {
      nextTypes = [...selectedTypes, t];
    }
    setSelectedTypes(nextTypes);
    setTypeCounts(distributeCountAcrossTypes(totalQuestions, nextTypes));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please provide an assessment title.");
      return;
    }
    if (effectiveSkillIds.length === 0) {
      setError("Please select at least one competency skill.");
      return;
    }
    if (totalQuestions <= 0) {
      setError("Please specify a valid total number of questions.");
      return;
    }

    if (selectedTypes.length === 0) {
      setError("Please select at least one question format.");
      return;
    }

    // Check bank availability if autoGenerateMissing is false
    if (!autoGenerateMissing && availableInBankForLadder < totalQuestions) {
      setError(
        `Question Bank has only ${availableInBankForLadder}/${totalQuestions} questions for the selected cognitive tiers. Enable On-Demand AI Fallback to generate missing questions automatically.`,
      );
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // Build custom_distribution by distributing each ladder tier count across effective skills
      const custom_distribution: { skill_id: string; difficulty: string; count: number }[] = [];
      const numSkills = effectiveSkillIds.length;

      ladderBreakdown.forEach((tier) => {
        if (tier.count <= 0) return;
        const base = Math.floor(tier.count / numSkills);
        const rem = tier.count % numSkills;
        effectiveSkillIds.forEach((skillId, idx) => {
          const c = base + (idx < rem ? 1 : 0);
          if (c > 0) {
            custom_distribution.push({
              skill_id: skillId,
              difficulty: tier.levelKey,
              count: c,
            });
          }
        });
      });

      const payload: QuizGenerateBlueprintRequest = {
        title: title.trim(),
        description: null,
        time_limit_minutes: 45,
        passing_percentage: 70,
        max_attempts: 1,
        target_skill_ids: effectiveSkillIds,
        target_levels: ladderBreakdown.map((t) => t.levelKey),
        target_skill_level: targetSkillLevel,
        questions_per_level: Math.max(1, Math.round(totalQuestions / (effectiveSkillIds.length || 1))),
        custom_distribution,
        question_types: selectedTypes,
        type_distribution: typeCounts,
        auto_generate_missing: autoGenerateMissing,
        shuffle_questions: shuffleQuestions,
        shuffle_options: shuffleOptions,
        show_solutions_after_submission: showSolutionsAfterSubmission,
      };

      const quiz = await quizApi.generateFromBlueprint(classId, payload);
      onClose();
      router.push(`/teacher/class/${classId}/quizzes/${quiz.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate quiz.");
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next && !submitting ? onClose() : undefined)}>
      <DialogContent className="max-h-[92vh] w-[95vw] sm:max-w-3xl md:max-w-4xl lg:max-w-5xl p-0 flex flex-col gap-0 overflow-hidden bg-white shadow-2xl rounded-2xl">
        <form onSubmit={handleSubmit} className="flex flex-col h-full max-h-[92vh] overflow-hidden">
          {/* STICKY / FIXED HEADER */}
          <div className="p-5 sm:p-6 border-b bg-white shrink-0 z-10 shadow-xs">
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                  <ClipboardCheck className="size-5" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    Generate Quiz
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    AI-assisted assessment generator with automated cognitive ladder scaffolding.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
          </div>

          {/* SCROLLABLE BODY */}
          <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-6">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Section 1: Assessment Title */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                1. Quiz Title
              </h4>
              <Input
                id="quiz-title"
                placeholder="e.g. Midterm Competency Assessment"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 text-sm font-medium"
                required
              />
            </div>

            {/* Section 2: Learning Scope Target */}
            <div className="space-y-2.5 border-t pt-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  2. Learning Scope Target
                </h4>
                <span className="text-xs text-slate-500 font-medium">
                  {skillScope === "ALL" ? `All ${skills.length} Course Skills` : "Single Skill Focused"}
                </span>
              </div>

              {loadingData ? (
                <div className="py-3 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <LoaderCircle className="size-4 animate-spin text-indigo-600" />
                  Loading course skills...
                </div>
              ) : skills.length === 0 ? (
                <div className="p-3 rounded-lg border border-dashed text-center text-xs text-slate-500">
                  No skills defined for this class yet.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSkillScope("ALL")}
                      className={`p-3 rounded-lg border text-left transition flex items-start justify-between ${
                        skillScope === "ALL"
                          ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <div>
                        <span className="text-xs font-bold block flex items-center gap-1.5">
                          <Layers className="size-3.5 text-indigo-600" /> All Course Skills (Comprehensive)
                        </span>
                        <span className="text-[11px] text-slate-500 font-normal mt-0.5 block">
                          Full learning outcomes balanced across all {skills.length} skills
                        </span>
                      </div>
                      <input
                        type="radio"
                        name="skillScope"
                        checked={skillScope === "ALL"}
                        onChange={() => setSkillScope("ALL")}
                        className="mt-0.5 text-indigo-600 pointer-events-none"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSkillScope("SPECIFIC");
                        if (!specificSkillId && skills.length > 0) {
                          setSpecificSkillId(skills[0].id);
                        }
                      }}
                      className={`p-3 rounded-lg border text-left transition flex items-start justify-between ${
                        skillScope === "SPECIFIC"
                          ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <div>
                        <span className="text-xs font-bold block flex items-center gap-1.5">
                          <Folder className="size-3.5 text-indigo-600" /> Specific Skill Focused
                        </span>
                        <span className="text-[11px] text-slate-500 font-normal mt-0.5 block">
                          Target a single competency or topic module
                        </span>
                      </div>
                      <input
                        type="radio"
                        name="skillScope"
                        checked={skillScope === "SPECIFIC"}
                        onChange={() => setSkillScope("SPECIFIC")}
                        className="mt-0.5 text-indigo-600 pointer-events-none"
                      />
                    </button>
                  </div>

                  {skillScope === "SPECIFIC" && skills.length > 0 && (
                    <div className="pt-1.5">
                      <Label htmlFor="specific-skill-select" className="text-xs font-semibold text-slate-700 block mb-1">
                        Choose Skill to Assess:
                      </Label>
                      <Select
                        value={specificSkillId}
                        onValueChange={(val) => setSpecificSkillId(val)}
                      >
                        <SelectTrigger id="specific-skill-select" className="w-full h-9 text-xs">
                          <SelectValue placeholder="Choose a skill to assess" />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {skills.map((s) => (
                            <SelectItem key={s.id} value={s.id} className="text-xs">
                              {s.code} — {s.name} {s.category ? `(${s.category})` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section 3: Total Questions & Question Formats */}
            <div className="space-y-4 border-t pt-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  3. Total Questions & Question Formats
                </h4>
                <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 font-bold text-xs">
                  {totalBankAvailable} available in Bank
                </Badge>
              </div>

              {/* Total Questions Buttons */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-700">
                    Total Questions: <span className="text-indigo-600 font-extrabold text-sm">{totalQuestions}</span>
                  </Label>
                  <span className="text-xs text-slate-500">
                    {skillScope === "ALL" && skills.length > 0 && (
                      <>~{Math.max(1, Math.round(totalQuestions / skills.length))} questions / skill</>
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-2">
                  {[20, 30, 40, 50, 60].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => {
                        setIsCustomTotal(false);
                        handleTotalQuestionsChange(count);
                      }}
                      className={`py-2 rounded-lg border text-xs font-semibold transition ${
                        !isCustomTotal && totalQuestions === count
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIsCustomTotal(true)}
                    className={`py-2 rounded-lg border text-xs font-semibold transition ${
                      isCustomTotal
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    Custom
                  </button>
                </div>

                {isCustomTotal && (
                  <div className="flex items-center gap-2 pt-1.5">
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={totalQuestions}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        handleTotalQuestionsChange(Math.min(100, Math.max(1, val || 1)));
                      }}
                      placeholder="e.g. 20"
                      className="w-24 h-8 text-xs font-semibold"
                    />
                    <span className="text-xs text-slate-500">total questions (1 - 100)</span>
                  </div>
                )}
              </div>

              {/* Question Formats (Checkable toggles with AI auto-allocation) */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700 block">
                      Question Formats
                    </Label>
                    <span className="text-[11px] text-slate-500">
                      Tick to include format types. AI will automatically balance questions across selected types.
                    </span>
                  </div>
                  <Badge variant="outline" className="text-xs font-bold bg-indigo-50 text-indigo-700 border-indigo-200">
                    {selectedTypes.length} format{selectedTypes.length > 1 ? "s" : ""} active
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {QUESTION_FORMAT_CONFIG.map((item) => {
                    const isSelected = selectedTypes.includes(item.type);
                    const bankCount = availability?.bank_type_counts?.[item.type] ?? 0;
                    const autoCount = typeCounts[item.type] ?? 0;

                    return (
                      <div
                        key={item.type}
                        onClick={() => toggleType(item.type)}
                        className={`p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-500 shadow-xs"
                            : "border-slate-200 bg-white hover:bg-slate-50 opacity-70"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between w-full">
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleType(item.type)}
                                onClick={(e) => e.stopPropagation()}
                                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4 cursor-pointer"
                              />
                              <span className="text-xs font-bold text-slate-800">{item.label}</span>
                            </label>
                            {isSelected && (
                              <span className="text-xs font-semibold text-slate-700">~{autoCount} items</span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 pl-6 leading-tight">
                            {item.desc}
                          </p>
                        </div>

                        <div className="mt-3 pt-2 border-t border-slate-200/70 flex items-center justify-between pl-6 text-xs">
                          <span className="text-[11px] text-slate-500 font-medium">
                            {bankCount} in bank
                          </span>
                          {!isSelected && (
                            <span className="text-[11px] text-slate-400 italic">Excluded</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 80/20 Strategy Note */}
              <div className="flex items-center justify-between text-[11.5px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <Info className="size-3.5 text-slate-400 shrink-0" />
                  <span>
                    Prioritizes Question Bank questions (~80%) and generates new questions on-demand (~20%).
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium shrink-0 ml-2">
                  {availableInBankForLadder} in bank
                </span>
              </div>
            </div>

            {/* Section 4: Target Competency Ceiling & Automated Bloom Ladder */}
            <div className="space-y-3.5 border-t pt-4">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  4. Target Skill Competency Level
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Select the highest level targeted for this assessment.
                </p>
              </div>

              {/* 5 Dreyfus Level Selector Buttons (Slider Removed) */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                {SKILL_DEPTH_LEVELS.map((lvl) => {
                  const isSelected = lvl.levelIndex === targetSkillLevel;
                  return (
                    <button
                      key={lvl.key}
                      type="button"
                      onClick={() => setTargetSkillLevel(lvl.levelIndex)}
                      className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                        isSelected
                          ? `${lvl.badgeBg} ring-2 ring-indigo-500 border-indigo-500 shadow-sm font-bold`
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-bold">{lvl.name}</span>
                        {isSelected && <CheckCircle2 className="size-3.5 text-indigo-600" />}
                      </div>
                      <span className="text-xs font-semibold mt-1 text-slate-900 block truncate">
                        {lvl.title}
                      </span>
                      <span className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">
                        {lvl.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Automated Cognitive Ladder Distribution Breakdown */}
              <div className="bg-slate-50/80 border border-slate-200/90 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <BrainCircuit className="size-4 text-indigo-600" />
                    AI Cognitive Ladder Scaffolding ({ladderBreakdown.length} tiers)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Distribution based on Bloom&apos;s Taxonomy
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {ladderBreakdown.map((tier) => {
                    const inBank = bankCountForLevel(tier.levelKey);
                    return (
                      <div
                        key={tier.levelKey}
                        className={`p-2.5 rounded-lg border flex flex-col justify-between ${tier.borderBg}`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-800">
                              {tier.levelName}
                            </span>
                            <Badge variant="outline" className={`text-[10px] px-1 py-0 font-bold ${tier.badgeColor}`}>
                              {tier.percentage}%
                            </Badge>
                          </div>
                          <span className={`text-xs font-extrabold mt-0.5 block ${tier.color}`}>
                            {tier.bloomName}
                          </span>
                        </div>

                        <div className="mt-2 pt-1.5 border-t border-slate-200/80 flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-900">
                            {tier.count} {tier.count === 1 ? "item" : "items"}
                          </span>
                          <span className={`text-[10px] font-medium ${inBank >= tier.count ? "text-emerald-600" : "text-amber-600"}`}>
                            ({inBank} in bank)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Collapsible Advanced Settings: Exam Options */}
            <div className="border-t pt-2">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full flex items-center justify-between p-3.5 rounded-xl border border-slate-200/90 bg-slate-50/80 hover:bg-slate-100 transition text-left group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                    <SlidersHorizontal className="size-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800">
                      Exam Delivery Options
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {showAdvanced
                        ? "Click to collapse exam settings"
                        : "Configure answer key visibility, shuffling, and AI synthesis fallbacks"}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`size-4 text-slate-400 transition-transform duration-200 group-hover:text-slate-600 ${
                    showAdvanced ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showAdvanced && (
                <div className="mt-4 space-y-4 pt-1 bg-slate-50/50 p-4 rounded-xl border border-slate-200/80">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={autoGenerateMissing}
                      onChange={(e) => setAutoGenerateMissing(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-800">
                        On-Demand AI Fallback (Synthesize & Save to Bank)
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Automatically synthesizes missing questions from course materials if Question Bank has fewer questions than needed, and stores newly generated questions into the bank.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={showSolutionsAfterSubmission}
                      onChange={(e) => setShowSolutionsAfterSubmission(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-800">
                        Allow students to view answer key & explanations after submission
                      </span>
                      <p className="text-[11px] text-slate-500">
                        When enabled, students see correct answers and explanations after submitting. Uncheck for formal examinations.
                      </p>
                    </div>
                  </label>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={shuffleQuestions}
                        onChange={(e) => setShuffleQuestions(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <Shuffle className="size-3.5 text-slate-400" />
                      <span>Shuffle question sequence</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={shuffleOptions}
                        onChange={(e) => setShuffleOptions(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <Shuffle className="size-3.5 text-slate-400" />
                      <span>Shuffle options (A, B, C, D)</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky / Fixed Footer Actions */}
          <div className="p-4 px-6 border-t bg-slate-50/80 shrink-0 z-10">
            <DialogFooter className="flex items-center justify-end gap-2 sm:gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || totalQuestions === 0}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs"
              >
                {submitting ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin mr-1.5" />
                    Assembling & Synthesizing Quiz...
                  </>
                ) : (
                  <>
                    <ClipboardCheck className="size-4 mr-1.5" />
                    Generate Quiz
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
