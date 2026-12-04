"use client";

import * as React from "react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  LoaderCircle,
  PencilLine,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { ClassPageHeader } from "@/components/shared/ClassPageHeader";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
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
import {
  quizApi,
  type QuizDetail,
  type QuizMetadataUpdate,
  type QuizQuestion,
  type QuizQuestionInput,
} from "@/lib/quiz-api";
import { QuizQuestionEditor } from "@/features/quizzes/quiz-question-editor";
import { fromDateTimeLocal, toDateTimeLocal } from "@/features/quizzes/quiz-take-utils";

const TYPE_CONFIG: Record<
  string,
  { label: string; badgeBg: string; badgeText: string }
> = {
  SINGLE_CHOICE: {
    label: "Single Choice",
    badgeBg: "bg-indigo-50",
    badgeText: "text-indigo-700 border-indigo-200",
  },
  MULTIPLE_CHOICE: {
    label: "Multiple Choice",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700 border-purple-200",
  },
  FILL_IN_BLANK: {
    label: "Fill in Blank",
    badgeBg: "bg-emerald-50",
    badgeText: "text-emerald-700 border-emerald-200",
  },
};

const DIFFICULTY_CONFIG: Record<
  string,
  { label: string; badgeBg: string; badgeText: string; description: string }
> = {
  REMEMBER: {
    label: "Remember",
    badgeBg: "bg-indigo-50",
    badgeText: "text-indigo-700 border-indigo-200",
    description: "Recall & Syntax",
  },
  UNDERSTAND: {
    label: "Understand",
    badgeBg: "bg-sky-50",
    badgeText: "text-sky-700 border-sky-200",
    description: "Concepts & Semantics",
  },
  APPLY: {
    label: "Apply",
    badgeBg: "bg-emerald-50",
    badgeText: "text-emerald-700 border-emerald-200",
    description: "Problem-Solving & Code",
  },
  ANALYZE: {
    label: "Analyze",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700 border-purple-200",
    description: "Debugging & Architecture",
  },
};

function getBloomTier(diff?: string | null): string {
  if (!diff) return "REMEMBER";
  const upper = diff.toUpperCase();
  if (upper in DIFFICULTY_CONFIG) return upper;
  if (upper === "NO_EXPERIENCE" || upper === "NOVICE") return "REMEMBER";
  if (upper === "BASIC" || upper === "BEGINNER") return "UNDERSTAND";
  if (upper === "INTERMEDIATE" || upper === "COMPETENT") return "APPLY";
  if (upper === "ADVANCED" || upper === "PROFICIENT" || upper === "EXPERT" || upper === "MASTER") return "ANALYZE";
  return "REMEMBER";
}

function formatPoints(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0$/, "");
}

export function QuizReview({ classId, quizId }: { classId: string; quizId: string }) {
  const [quiz, setQuiz] = React.useState<QuizDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [savingQuestion, setSavingQuestion] = React.useState(false);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<QuizQuestion | null>(null);
  const [regenerating, setRegenerating] = React.useState<QuizQuestion | null>(null);
  const [regenerateError, setRegenerateError] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<QuizQuestion | null>(null);
  const [approveOpen, setApproveOpen] = React.useState(false);
  const [reopenOpen, setReopenOpen] = React.useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = React.useState(false);
  const [form, setForm] = React.useState<QuizMetadataUpdate>({});
  const [dirty, setDirty] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>({});
  const listTopRef = React.useRef<HTMLElement | null>(null);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  React.useEffect(() => {
    let cancelled = false;
    quizApi
      .getQuiz(classId, quizId)
      .then((detail) => {
        if (cancelled) return;
        setQuiz(detail);
        setError(null);
        setForm({
          title: detail.title,
          description: detail.description,
          time_limit_minutes: detail.time_limit_minutes ?? 45,
          passing_percentage: detail.passing_percentage ?? 70,
          opens_at: detail.opens_at,
          closes_at: detail.closes_at,
          max_attempts: detail.max_attempts ?? 1,
        });
        setDirty(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load this quiz.");
      });
    return () => {
      cancelled = true;
    };
  }, [classId, quizId]);

  const isDraft = quiz?.status === "DRAFT";
  const isPublished = quiz?.status === "PUBLISHED";

  function applyDetail(detail: QuizDetail) {
    setQuiz(detail);
    setForm({
      title: detail.title,
      description: detail.description,
      time_limit_minutes: detail.time_limit_minutes ?? 45,
      passing_percentage: detail.passing_percentage ?? 70,
      opens_at: detail.opens_at,
      closes_at: detail.closes_at,
      max_attempts: detail.max_attempts ?? 1,
    });
    setDirty(false);
  }

  async function saveMetadata() {
    setBusy(true);
    try {
      applyDetail(await quizApi.updateQuiz(classId, quizId, form));
      toast.success("Quiz settings saved.", { duration: 3000 });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save quiz settings.", { duration: 4000 });
    } finally {
      setBusy(false);
    }
  }

  async function saveQuestion(payload: QuizQuestionInput) {
    setSavingQuestion(true);
    try {
      const detail = editing
        ? await quizApi.updateQuestion(classId, quizId, editing.id, payload)
        : await quizApi.addQuestion(classId, quizId, payload);
      applyDetail(detail);
      setEditorOpen(false);
      setEditing(null);
      toast.success(editing ? "Question saved." : "Question added.", { duration: 3000 });
    } finally {
      setSavingQuestion(false);
    }
  }

  async function regenerate(instructions: string) {
    if (!regenerating) return;
    setBusy(true);
    setRegenerateError(null);
    try {
      const detail = await quizApi.regenerateQuestion(classId, quizId, regenerating.id, instructions);
      applyDetail(detail);
      toast.success("Question regenerated.", { duration: 3000 });
      setRegenerating(null);
    } catch (err) {
      setRegenerateError(err instanceof Error ? err.message : "Could not regenerate this question.");
    } finally {
      setBusy(false);
    }
  }

  async function removeQuestion() {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      applyDetail(await quizApi.deleteQuestion(classId, quizId, pendingDelete.id));
      toast.success("Question deleted.", { duration: 3000 });
      setPendingDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete this question.", { duration: 4000 });
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    setBusy(true);
    try {
      applyDetail(await quizApi.approveQuiz(classId, quizId));
      toast.success("Quiz approved.", { duration: 3000 });
      setApproveOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not approve this quiz.", { duration: 4000 });
    } finally {
      setBusy(false);
    }
  }

  async function reopen() {
    setBusy(true);
    try {
      applyDetail(await quizApi.reopenQuiz(classId, quizId));
      toast.success("Quiz reopened for editing.", { duration: 3000 });
      setReopenOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reopen this quiz.", { duration: 4000 });
    } finally {
      setBusy(false);
    }
  }

  async function exportQuiz() {
    if (!quiz) return;
    setBusy(true);
    try {
      await quizApi.exportQuiz(classId, quizId, quiz.title);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download the quiz.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !quiz) {
    return (
      <div className="space-y-4">
        <Link
          href={`/teacher/class/${classId}/quizzes`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" /> Quizzes
        </Link>
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <LoaderCircle className="size-4 animate-spin" />
        Loading quiz…
      </div>
    );
  }

  const totalAfter = quiz.questions.reduce((sum, question) => sum + question.points, 0);
  const livePassingPercentage = form.passing_percentage ?? quiz.passing_percentage ?? 70;
  const currentQuestionCount = quiz.questions.length;
  const passingQuestionsCount = Math.ceil((currentQuestionCount * livePassingPercentage) / 100);

  return (
    <div className="space-y-5">
      <ClassPageHeader
        backLink={{ href: `/teacher/class/${classId}/quizzes`, label: "Quizzes" }}
        title={quiz.title}
        subtitle={
          isPublished && quiz.approved_at
            ? `Approved by ${quiz.approved_by_name ?? "a teacher"} on ${new Date(quiz.approved_at).toLocaleDateString()}`
            : isDraft
              ? "Awaiting your review"
              : "Archived"
        }
        badge={
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
            {quiz.status}
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isDraft && (
              <Button
                onClick={() => setApproveOpen(true)}
                disabled={busy || quiz.questions.length === 0}
                title={
                  quiz.questions.length === 0
                    ? "Add at least one question before approving"
                    : undefined
                }
              >
                <CheckCircle2 /> Approve
              </Button>
            )}
            {!isDraft && (
              <Button asChild variant="outline">
                <Link href={`/teacher/class/${classId}/quizzes/${quizId}/results`}>
                  <BarChart3 /> Results
                </Link>
              </Button>
            )}
            {(isPublished || quiz.status === "ARCHIVED") && (
              <Button onClick={() => void exportQuiz()} disabled={busy}>
                <Download /> Export
              </Button>
            )}
            {isPublished && (
              <Button variant="outline" onClick={() => setReopenOpen(true)} disabled={busy}>
                <Undo2 /> Reopen for editing
              </Button>
            )}
          </div>
        }
      />

      {/* Horizontal Assessment Summary Bar */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left section: Totals, Question Type Breakdown & Parameters */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            {/* Total Questions */}
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {quiz.question_count}
              </span>
              <span className="text-sm font-semibold text-slate-700">
                {quiz.question_count === 1 ? "question" : "questions"}
              </span>
            </div>

            <div className="hidden sm:block h-6 w-px bg-slate-200" />

            {/* Question Type Breakdown */}
            <div className="flex flex-wrap items-center gap-2">
              {Object.entries(quiz.question_type_counts).map(([type, count]) => {
                const label =
                  type === "SINGLE_CHOICE"
                    ? "Single Choice"
                    : type === "MULTIPLE_CHOICE"
                    ? "Multiple Choice"
                    : type === "FILL_IN_BLANK"
                    ? "Fill in Blank"
                    : type.replaceAll("_", " ");
                return (
                  <span
                    key={type}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium"
                  >
                    <span>{label}:</span>
                    <strong className="text-slate-900 font-bold">{count}</strong>
                  </span>
                );
              })}
            </div>

            <div className="hidden lg:block h-6 w-px bg-slate-200" />

            {/* Parameter Badges */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                <span>Time limit:</span>
                <strong className="ml-1 text-slate-900 font-semibold">{form.time_limit_minutes ?? 45} mins</strong>
              </span>
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                <span>Attempts:</span>
                <strong className="ml-1 text-slate-900 font-semibold">{form.max_attempts ?? 1}</strong>
              </span>
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                <span>Pass:</span>
                <strong className="ml-1 font-bold">{formatPoints(livePassingPercentage)}%</strong>
                {currentQuestionCount > 0 && (
                  <span className="ml-1 font-normal text-emerald-700">
                    ({passingQuestionsCount}/{currentQuestionCount} {currentQuestionCount === 1 ? "question" : "questions"})
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Right section: Settings button */}
          <div className="flex items-center justify-end shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSettingsModalOpen(true)}
              className="flex items-center gap-1.5 text-xs font-semibold hover:bg-slate-50 border-slate-300 h-9"
            >
              <Settings className="size-3.5 text-slate-600" />
              <span>Settings</span>
              {dirty && (
                <span className="size-2 rounded-full bg-amber-500" title="Unsaved changes" />
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* Assessment Settings Modal */}
      <Dialog open={settingsModalOpen} onOpenChange={setSettingsModalOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="size-5 text-indigo-600" />
              Assessment Settings
            </DialogTitle>
            <DialogDescription>
              Configure title, time limit, passing percentage, attempts, and schedule.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {!isDraft && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                This quiz is already approved / published. Reopen the quiz to edit its settings.
              </p>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="qs-title" className="text-xs font-semibold text-slate-700">
                Quiz Title
              </Label>
              <Input
                id="qs-title"
                value={form.title ?? ""}
                onChange={(event) => {
                  setForm((c) => ({ ...c, title: event.target.value }));
                  setDirty(true);
                }}
                disabled={busy || !isDraft}
                className="text-sm"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="qs-description" className="text-xs font-semibold text-slate-700">
                Description
              </Label>
              <textarea
                id="qs-description"
                rows={2}
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm"
                value={form.description ?? ""}
                onChange={(event) => {
                  setForm((c) => ({ ...c, description: event.target.value }));
                  setDirty(true);
                }}
                disabled={busy || !isDraft}
              />
            </div>

            {/* Three key defaults requested: 45 mins, 1 attempt, 70% passing */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="qs-time" className="text-xs font-semibold text-slate-700">
                  Time limit (mins)
                </Label>
                <Input
                  id="qs-time"
                  type="number"
                  min="1"
                  placeholder="45"
                  value={form.time_limit_minutes ?? ""}
                  onChange={(event) => {
                    const raw = event.target.value;
                    setForm((c) => ({
                      ...c,
                      time_limit_minutes: raw === "" ? null : Number(raw),
                    }));
                    setDirty(true);
                  }}
                  disabled={busy || !isDraft}
                  className="text-sm"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="qs-attempts" className="text-xs font-semibold text-slate-700">
                  Attempts allowed
                </Label>
                <Input
                  id="qs-attempts"
                  type="number"
                  min="1"
                  placeholder="1"
                  value={form.max_attempts ?? ""}
                  onChange={(event) => {
                    const raw = event.target.value;
                    setForm((c) => ({
                      ...c,
                      max_attempts: raw === "" ? null : Number(raw),
                    }));
                    setDirty(true);
                  }}
                  disabled={busy || !isDraft}
                  className="text-sm"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="qs-passing" className="text-xs font-semibold text-slate-700">
                  Passing score (%)
                </Label>
                <Input
                  id="qs-passing"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  placeholder="70"
                  value={form.passing_percentage ?? ""}
                  onChange={(event) => {
                    const raw = event.target.value;
                    setForm((c) => ({
                      ...c,
                      passing_percentage: raw === "" ? null : Number(raw),
                    }));
                    setDirty(true);
                  }}
                  disabled={busy || !isDraft}
                  className="text-sm"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-500">
              Passing requirement: <strong>{formatPoints(livePassingPercentage)}%</strong>
              {currentQuestionCount > 0 && (
                <span> ({passingQuestionsCount} of {currentQuestionCount} {currentQuestionCount === 1 ? "question" : "questions"} needed to pass)</span>
              )}
            </p>

            {/* Datetime window row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div className="grid gap-1.5">
                <Label htmlFor="qs-open" className="text-xs font-semibold text-slate-700">
                  Opens at (optional)
                </Label>
                <Input
                  id="qs-open"
                  type="datetime-local"
                  value={toDateTimeLocal(form.opens_at ?? null)}
                  onChange={(event) => {
                    setForm((c) => ({
                      ...c,
                      opens_at: fromDateTimeLocal(event.target.value),
                    }));
                    setDirty(true);
                  }}
                  disabled={busy || !isDraft}
                  className="text-xs"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="qs-close" className="text-xs font-semibold text-slate-700">
                  Closes at (optional)
                </Label>
                <Input
                  id="qs-close"
                  type="datetime-local"
                  value={toDateTimeLocal(form.closes_at ?? null)}
                  onChange={(event) => {
                    setForm((c) => ({
                      ...c,
                      closes_at: fromDateTimeLocal(event.target.value),
                    }));
                    setDirty(true);
                  }}
                  disabled={busy || !isDraft}
                  className="text-xs"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => setSettingsModalOpen(false)}>
              Close
            </Button>
            {isDraft && (
              <Button
                onClick={async () => {
                  await saveMetadata();
                  setSettingsModalOpen(false);
                }}
                disabled={busy || !dirty}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                {busy && <LoaderCircle className="animate-spin mr-1.5 size-4" />}
                Save Settings
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {(() => {
        const PAGE_SIZE = 10;
        const totalQuestions = quiz.questions.length;
        const totalPages = Math.max(1, Math.ceil(totalQuestions / PAGE_SIZE));
        const safeCurrentPage = Math.min(currentPage, totalPages);
        const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;
        const visibleQuestions = quiz.questions.slice(startIndex, startIndex + PAGE_SIZE);

        return (
          <section ref={listTopRef} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">
                Questions ({quiz.question_count})
                {totalPages > 1 && (
                  <span className="text-xs font-normal text-slate-500 ml-2">
                    · Showing {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, totalQuestions)} of {totalQuestions}
                  </span>
                )}
              </h2>
              {isDraft && (
                <Button
                  onClick={() => {
                    setEditing(null);
                    setEditorOpen(true);
                  }}
                  disabled={busy}
                >
                  <Plus className="w-4 h-4 mr-1" /> Add question
                </Button>
              )}
            </div>

            {!isDraft && (
              <p className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-foreground">
                Reopen the quiz to edit its questions.
              </p>
            )}

            {totalQuestions === 0 ? (
              <p className="rounded-md border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                This quiz has no questions yet.
              </p>
            ) : (
              <div className="space-y-4">
                {visibleQuestions.map((question, index) => {
                  const globalIdx = startIndex + index + 1;
                  const isExpanded = !!expandedIds[question.id];
                  const typeConf = TYPE_CONFIG[question.question_type] || {
                    label: question.question_type,
                    badgeBg: "bg-slate-50",
                    badgeText: "text-slate-700 border-slate-200",
                  };
                  const bloomTier = getBloomTier(question.difficulty);
                  const diffConf = DIFFICULTY_CONFIG[bloomTier];

                  return (
                    <div
                      key={question.id}
                      className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 transition hover:border-slate-300"
                    >
                      {/* Card Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-400">#{globalIdx}</span>

                          {/* Question Type Badge */}
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${typeConf.badgeBg} ${typeConf.badgeText}`}
                          >
                            {typeConf.label}
                          </span>

                          {/* Bloom Cognitive Level Badge */}
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${diffConf.badgeBg} ${diffConf.badgeText}`}
                            title={diffConf.description}
                          >
                            {diffConf.label}
                          </span>

                          {/* Skill Tag */}
                          {(question.skill_name || question.skill_code) && (
                            <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-slate-100 text-slate-700 border border-slate-200">
                              {question.skill_name || question.skill_code}
                            </span>
                          )}
                        </div>

                        {/* Actions & Points */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-500">
                            {formatPoints(question.points)} pt
                          </span>

                          {isDraft && (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => {
                                  setEditing(question);
                                  setEditorOpen(true);
                                }}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 transition rounded-md hover:bg-slate-50"
                                title="Edit question"
                                disabled={busy}
                              >
                                <PencilLine className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => {
                                  setRegenerateError(null);
                                  setRegenerating(question);
                                }}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 transition rounded-md hover:bg-slate-50"
                                title="Regenerate / swap question"
                                disabled={busy}
                              >
                                <RefreshCw className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => setPendingDelete(question)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 transition rounded-md hover:bg-slate-50"
                                title="Delete question"
                                disabled={busy}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Question Stem */}
                      <div className="pt-3">
                        <p className="text-base font-semibold text-slate-900 leading-relaxed">
                          {question.question}
                        </p>
                      </div>

                      {/* Choices (Single / Multiple) */}
                      {question.question_type !== "FILL_IN_BLANK" && question.options && question.options.length > 0 && (
                        <div className="mt-3.5">
                          {question.question_type === "MULTIPLE_CHOICE" ? (
                            /* Multiple Choice: Vertical boxes from top to bottom, NO A B C D, tick into checkboxes */
                            <div className="flex flex-col space-y-2">
                              {question.options.map((opt) => (
                                <div
                                  key={opt.id || opt.option_label}
                                  className={`w-full p-3 rounded-lg border text-sm flex items-center gap-3 transition-colors ${
                                    opt.is_correct
                                      ? "bg-emerald-50/70 border-emerald-300 text-emerald-950 font-medium"
                                      : "bg-slate-50/40 border-slate-200 text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  <div
                                    className={`w-5 h-5 rounded flex items-center justify-center shrink-0 transition-colors ${
                                      opt.is_correct
                                        ? "bg-emerald-600 border border-emerald-600 text-white shadow-xs"
                                        : "border-2 border-slate-300 bg-white"
                                    }`}
                                  >
                                    {opt.is_correct && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </div>
                                  <span className="flex-1 leading-snug">{opt.option_text}</span>
                                  {opt.is_correct && (
                                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md shrink-0">
                                      Correct
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            /* Single Choice: Traditional 2-column grid with circular A, B, C, D */
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {question.options.map((opt) => (
                                <div
                                  key={opt.id || opt.option_label}
                                  className={`p-2.5 rounded-lg border text-sm flex items-start gap-2.5 transition-colors ${
                                    opt.is_correct
                                      ? "bg-emerald-50/70 border-emerald-300 text-emerald-950 font-medium"
                                      : "bg-slate-50/50 border-slate-200 text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  <span
                                    className={`w-5 h-5 flex items-center justify-center rounded-full text-xs font-bold shrink-0 ${
                                      opt.is_correct
                                        ? "bg-emerald-600 text-white shadow-xs"
                                        : "bg-slate-200 text-slate-600"
                                    }`}
                                  >
                                    {opt.option_label}
                                  </span>
                                  <span className="flex-1 leading-snug">{opt.option_text}</span>
                                  {opt.is_correct && (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 pt-0.5" />
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Fill in Blank accepted answers */}
                      {question.question_type === "FILL_IN_BLANK" && (
                        <div className="mt-3.5 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                          <span className="font-semibold text-foreground">Accepted Answers: </span>
                          <span className="text-muted-foreground">
                            {question.grading_config?.correct_answers && question.grading_config.correct_answers.length > 0
                              ? question.grading_config.correct_answers.join(" | ")
                              : question.rubric || "(Defined in rubric)"}
                          </span>
                        </div>
                      )}

                      {/* Expandable Explanation & Material Reference */}
                      {(question.explanation || question.source_reference || question.skill_code || question.skill_name) && (
                        <div className="mt-4 pt-3 border-t border-slate-100">
                          <button
                            onClick={() => toggleExpand(question.id)}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" /> Hide Explanation & Skill
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" /> View Explanation & Skill Reference
                              </>
                            )}
                          </button>

                          {isExpanded && (
                            <div className="mt-2.5 space-y-2.5 p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-700">
                              {(question.skill_name || question.skill_code) && (
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-900 shrink-0">Skill: </span>
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200/70 text-indigo-900 font-medium text-[11px]">
                                    {question.skill_name || question.skill_code}
                                  </span>
                                </div>
                              )}
                              {question.explanation && (
                                <div className={(question.skill_code || question.skill_name) ? "pt-2 border-t border-slate-200/80" : ""}>
                                  <span className="font-semibold text-slate-900">Explanation: </span>
                                  <span className="leading-relaxed">{question.explanation}</span>
                                </div>
                              )}
                              {question.source_reference && (
                                <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
                                  <span className="font-semibold text-slate-900 shrink-0">Source Reference: </span>
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200/70 text-indigo-900 font-medium text-[11px]">
                                    <BookOpen className="w-3 h-3 text-indigo-600" />
                                    {question.source_reference}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Pagination Controls (10 questions per page) */}
                {totalPages > 1 && (
                  <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs mt-4">
                    <Pagination
                      page={safeCurrentPage}
                      pageCount={totalPages}
                      total={totalQuestions}
                      itemLabel="questions"
                      onChange={(newPage) => {
                        setCurrentPage(newPage);
                        requestAnimationFrame(() => {
                          if (listTopRef.current) {
                            listTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                          }
                          const scrollParent = listTopRef.current?.closest(".overflow-y-auto");
                          if (scrollParent) {
                            scrollParent.scrollTo({ top: 0, behavior: "smooth" });
                          }
                          if (typeof window !== "undefined") {
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }
                        });
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {dirty && (
              <p className="text-sm text-slate-500">
                Unsaved settings — total after saving: {formatPoints(totalAfter)} points.
              </p>
            )}
          </section>
        );
      })()}

      <QuizQuestionEditor
        open={editorOpen}
        question={editing}
        classId={classId}
        saving={savingQuestion}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSave={saveQuestion}
      />

      <RegenerateDialog
        question={regenerating}
        busy={busy}
        error={regenerateError}
        onClose={() => {
          setRegenerating(null);
          setRegenerateError(null);
        }}
        onSubmit={regenerate}
      />

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(next) => (!next && !busy ? setPendingDelete(null) : undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this question?</DialogTitle>
            <DialogDescription>
              The question and its options are removed permanently. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void removeQuestion()} disabled={busy}>
              Delete question
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={approveOpen}
        onOpenChange={(next) => (!next && !busy ? setApproveOpen(false) : undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve “{quiz.title}”?</DialogTitle>
            <DialogDescription>
              {quiz.question_count} question{quiz.question_count === 1 ? "" : "s"} ·{" "}
              {formatPoints(quiz.total_points)} points. Once approved the questions are locked and
              the quiz becomes visible to students. You can reopen it later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={() => void approve()} disabled={busy}>
              Approve quiz
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={reopenOpen}
        onOpenChange={(next) => (!next && !busy ? setReopenOpen(false) : undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reopen for editing?</DialogTitle>
            <DialogDescription>
              The quiz returns to draft and its approval record is cleared.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReopenOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={() => void reopen()} disabled={busy}>
              Reopen quiz
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RegenerateDialog({
  question,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  question: QuizQuestion | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (instructions: string) => Promise<void>;
}) {
  const [instructions, setInstructions] = React.useState("");
  const [prevId, setPrevId] = React.useState<string | null>(null);

  if ((question?.id ?? null) !== prevId) {
    setPrevId(question?.id ?? null);
    setInstructions("");
  }

  return (
    <Dialog open={question !== null} onOpenChange={(next) => (!next && !busy ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Regenerate question</DialogTitle>
          <DialogDescription>
            The current question stays until the new one is ready.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="regen-instructions">What should change? (optional)</Label>
          <textarea
            id="regen-instructions"
            rows={3}
            maxLength={500}
            className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm"
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            disabled={busy}
          />
          <p className="text-right text-xs text-slate-500">{instructions.length} / 500</p>
        </div>
        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit(instructions)} disabled={busy}>
            {busy && <LoaderCircle className="animate-spin" />}
            {busy ? "Generating…" : "Regenerate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
