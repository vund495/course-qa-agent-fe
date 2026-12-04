"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BookOpen, RefreshCw } from "lucide-react";
import { AppSelect, type AppSelectOption } from "@/components/ui/app-select";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/shared/PageShell";
import { AttendancePageSkeleton } from "@/features/attendance/attendance-page-skeleton";
import { TeacherAttendanceWorkspace } from "@/features/attendance/teacher-attendance-workspace";
import { studentApi, type StudentClass } from "@/lib/student-api";

export function TeacherAttendancePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedClassId = searchParams.get("classId") ?? "";
  const [classes, setClasses] = React.useState<StudentClass[]>([]);
  const [selectedClassId, setSelectedClassId] = React.useState(requestedClassId);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadClasses = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const rows = await studentApi.classes();
      setClasses(rows);
      setSelectedClassId((current) => {
        if (current && rows.some((item) => item.id === current)) return current;
        return rows[0]?.id ?? "";
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load your classes.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load assigned classes once on mount.
    void loadClasses();
  }, [loadClasses]);

  // Honour a classId arriving from a link without refetching the class list —
  // refetching here used to re-enter the loading state and flash the skeleton.
  React.useEffect(() => {
    if (!requestedClassId) return;
    if (!classes.some((item) => item.id === requestedClassId)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync selection to the URL.
    setSelectedClassId(requestedClassId);
  }, [requestedClassId, classes]);

  const options: AppSelectOption[] = classes.map((item) => ({
    value: item.id,
    label: item.name,
    description: item.code,
    initials: item.code.slice(0, 2).toUpperCase(),
  }));
  const selectedClass = classes.find((item) => item.id === selectedClassId);

  const classFilter = (
    <div className="w-full min-w-0 sm:w-72">
      <AppSelect
        id="attendance-class-filter"
        aria-label="Filter attendance by class"
        value={selectedClassId}
        onValueChange={(classId) => {
          setSelectedClassId(classId);
          router.replace(`/teacher/attendance?classId=${encodeURIComponent(classId)}`, {
            scroll: false,
          });
        }}
        options={options}
        placeholder="Select a class"
        triggerClassName="w-full"
        contentClassName="w-[var(--radix-select-trigger-width)] min-w-0"
      />
    </div>
  );

  if (loading) {
    return <AttendancePageSkeleton />;
  }

  if (error) {
    return (
      <PageContainer>
        <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => void loadClasses()}>
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      </PageContainer>
    );
  }

  if (!selectedClass) {
    return (
      <PageContainer>
        <div className="rounded-xl border border-dashed border-[#DADADA] bg-white p-8 text-center">
          <BookOpen className="mx-auto size-8 text-[#8A8A8A]" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-semibold text-[#111111]">No assigned classes</h1>
          <p className="mt-1 text-sm text-[#6F6F6F]">Attendance will appear after a class is assigned to you.</p>
        </div>
      </PageContainer>
    );
  }

  return (
    <TeacherAttendanceWorkspace
      key={selectedClass.id}
      classId={selectedClass.id}
      classFilter={classFilter}
    />
  );
}
