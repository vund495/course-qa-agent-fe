"use client";

import * as React from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, RefreshCw } from "lucide-react";
import {
  attainmentStatusLabel,
  skillProfileApi,
  statusBadgeClass,
  type AttainmentStatus,
  type ClassSkillMatrix,
} from "@/lib/skill-profile-api";

const PAGE_SIZE = 25;

/**
 * AI-205 AC-05: class-wide attainment matrix for the trainer.
 * Shows the global highest attained level; never attempt or source-class evidence.
 * `refreshKey` is bumped by the page after assign/unassign so the columns reload.
 */
export function TeacherSkillMatrix({
  classId,
  refreshKey = 0,
}: {
  classId: string;
  refreshKey?: number;
}) {
  const [matrix, setMatrix] = React.useState<ClassSkillMatrix | null>(null);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState(0);
  const requestSeq = React.useRef(0);

  // Reset pagination and stale rows when the class or the refresh key changes.
  // This is the documented adjust-during-render pattern (same as ProfilePanel).
  const [trackedClassId, setTrackedClassId] = React.useState(classId);
  const [trackedRefreshKey, setTrackedRefreshKey] = React.useState(refreshKey);
  if (trackedClassId !== classId || trackedRefreshKey !== refreshKey) {
    setTrackedClassId(classId);
    setTrackedRefreshKey(refreshKey);
    setPage(1);
    setLoading(true);
    setError(null);
    setMatrix(null);
  }

  React.useEffect(() => {
    let cancelled = false;
    const requestId = ++requestSeq.current;
    skillProfileApi
      .classMatrix(classId, page, PAGE_SIZE)
      .then((data) => {
        if (cancelled || requestId !== requestSeq.current) return;
        setMatrix(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled || requestId !== requestSeq.current) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load the class matrix.",
        );
      })
      .finally(() => {
        if (!cancelled && requestId === requestSeq.current) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [classId, page, refreshKey, reloadToken]);

  const totalPages = matrix
    ? Math.max(1, Math.ceil(matrix.total_students / PAGE_SIZE))
    : 1;
  const levelsByStudent = React.useMemo(() => {
    const map = new Map<
      string,
      Map<string, { status: AttainmentStatus; level: string | null }>
    >();
    matrix?.rows.forEach((row) => {
      map.set(
        row.student_id,
        new Map(
          row.levels.map((cell) => [
            cell.skill_id,
            { status: cell.status, level: cell.level },
          ]),
        ),
      );
    });
    return map;
  }, [matrix]);

  const goToPage = (next: number) => {
    setLoading(true);
    setError(null);
    setPage(next);
  };

  const retry = () => {
    setLoading(true);
    setError(null);
    setReloadToken((value) => value + 1);
  };

  return (
    <section
      className="rounded-xl border border-slate-200 bg-white shadow-xs"
      aria-labelledby="class-attainment-matrix-heading"
      aria-busy={loading}
    >
      <div className="border-b border-slate-200 px-5 py-4">
        <h2
          id="class-attainment-matrix-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Student attainment matrix
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Global highest attained level per student and skill. Design and attempt
          evidence are not shared here.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 px-5 py-10 text-xs text-slate-500" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading attainment matrix…
        </div>
      ) : error ? (
        <div className="px-5 py-8" role="alert">
          <div className="flex items-start gap-2 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={retry}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : !matrix || matrix.skills.length === 0 ? (
        <p className="px-5 py-8 text-xs text-slate-500">
          No skills are assigned to this class yet.
        </p>
      ) : matrix.students.length === 0 ? (
        <p className="px-5 py-8 text-xs text-slate-500">
          No active students are enrolled in this class yet.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <caption className="sr-only">
                Highest attained skill level for each student in this class.
              </caption>
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th scope="col" className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-semibold">
                    Student
                  </th>
                  {matrix.skills.map((skill) => (
                    <th key={skill.skill_id} scope="col" className="px-3 py-3 font-semibold">
                      <span className="block">{skill.name}</span>
                      <span className="mt-0.5 block text-[10.5px] font-normal text-slate-500">
                        {skill.code}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matrix.students.map((student) => {
                  const cells = levelsByStudent.get(student.student_id);
                  return (
                    <tr key={student.student_id} className="hover:bg-slate-50/60">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 bg-white px-4 py-3 text-left font-medium text-slate-900"
                      >
                        <span className="block">{student.full_name}</span>
                        <span className="mt-0.5 block text-[10.5px] font-normal text-slate-500">
                          {student.student_code ?? "No student ID"}
                        </span>
                      </th>
                      {matrix.skills.map((skill) => {
                        const cell = cells?.get(skill.skill_id);
                        const status = cell?.status ?? "NOT_ASSESSED";
                        const level = cell?.level ?? null;
                        return (
                          <td key={skill.skill_id} className="px-3 py-3">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${statusBadgeClass(status, level)}`}
                            >
                              {attainmentStatusLabel(status, level)}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
            <p className="text-[11.5px] text-slate-500">
              {matrix.total_students} student{matrix.total_students === 1 ? "" : "s"} · page{" "}
              {matrix.page} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goToPage(Math.max(1, page - 1))}
                disabled={page <= 1 || loading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                onClick={() => goToPage(Math.min(totalPages, page + 1))}
                disabled={page >= totalPages || loading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
