"use client";
import * as React from "react";
import {
  AdminPageShell,
  ADMIN_CARD,
  ADMIN_INPUT,
} from "@/components/shared/AdminPageShell";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Modal } from "@/components/shared/Modal";
import { AppSelect } from "@/components/ui/app-select";
import { Button } from "@/components/ui/button";
import { DateInput, formatIsoDateForDisplay } from "@/components/ui/date-input";
import { formatMonthKey } from "@/features/attendance/calendar-month";
import { holidayApi, type Holiday, type HolidayBody } from "@/lib/holiday-api";
import { adminApi } from "@/lib/admin-api";
import { handoverApi, todayIso } from "@/lib/handover-api";
import {
  MonthCalendar,
  type CalendarEntry,
} from "./month-calendar";

type CalendarKind = "all" | "holiday" | "leave";

const KIND_OPTIONS = [
  { value: "all", label: "All" },
  { value: "holiday", label: "Holiday" },
  { value: "leave", label: "Teacher leave" },
] satisfies { value: CalendarKind; label: string }[];
const TYPE_OPTIONS = [
  { value: "admin", label: "Custom" },
  { value: "solar", label: "Solar calendar" },
  { value: "lunar", label: "Lunar calendar" },
] satisfies { value: HolidayBody["type"]; label: string }[];
const SCOPE_OPTIONS = [
  { value: "system", label: "System" },
  { value: "class", label: "Class" },
] satisfies { value: HolidayBody["scope"]; label: string }[];

const listLeavesByYear = (year: number) => handoverApi.listAdminLeaves(undefined, year);

function useCalendarSource<T, Key>(load: (key: Key) => Promise<T[]>, key: Key) {
  const [attempt, setAttempt] = React.useState(0);
  const [result, setResult] = React.useState<{
    key: Key;
    attempt: number;
    data?: T[];
    error?: string;
  }>();
  const current = result && result.key === key && result.attempt === attempt
    ? result
    : undefined;

  React.useEffect(() => {
    let active = true;
    load(key).then(
      (data) => {
        if (active) setResult({ key, attempt, data });
      },
      (cause) => {
        if (active) {
          setResult({ key, attempt, error: cause instanceof Error ? cause.message : "" });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [load, key, attempt]);

  return {
    data: current?.data ?? [],
    error: current?.error,
    loading: !current,
    refresh: () => setAttempt((value) => value + 1),
  };
}

export default function AdminHolidaysPage() {
  const [today] = React.useState(() => todayIso());
  const [selectedDay, setSelectedDay] = React.useState(today);
  const currentYear = Number(today.slice(0, 4));
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1].map((value) => ({
    value: String(value),
    label: String(value),
  }));
  const month = formatMonthKey(selectedDay);
  const year = Number(month.slice(0, 4));
  const [classId, setClassId] = React.useState("");
  const [kind, setKind] = React.useState<CalendarKind>("all");
  const holidays = useCalendarSource(holidayApi.list, year);
  const leaves = useCalendarSource(listLeavesByYear, year);
  const classSource = useCalendarSource(adminApi.classes, undefined);
  const classOptions = classSource.data.map(({ id, code }) => ({ value: id, label: code }));
  const [editing, setEditing] = React.useState<Holiday | "new" | null>(null);
  const [form, setForm] = React.useState<HolidayBody>({
    date: "",
    name: "",
    type: "admin",
    scope: "system",
    class_id: null,
  });
  const [busy, setBusy] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<Holiday | null>(null);
  const classCodes = new Map(classOptions.map(({ value, label }) => [value, label]));
  const holidayScope = (item: Holiday) =>
    item.scope === "system" ? "System" : (classCodes.get(item.class_id ?? "") ?? item.class_id);

  const visibleHolidays = holidays.data.filter(
    (item) => !classId || item.scope === "system" || item.class_id === classId,
  );
  const visibleLeaves = leaves.data.filter((item) => !classId || item.class_id === classId);
  const entries: CalendarEntry[] = [];

  if (kind !== "leave") {
    for (const item of visibleHolidays) {
      entries.push({
        key: `holiday-${item.id}`,
        title: item.name,
        scope: holidayScope(item) ?? "Class",
        from: item.date,
        to: item.date,
      });
    }
  }
  if (kind !== "holiday") {
    for (const item of visibleLeaves) {
      entries.push({
        key: `leave-${item.id}`,
        title: item.trainer_name ?? item.trainer_id,
        scope: item.class_id
          ? (item.class_name ?? classCodes.get(item.class_id) ?? item.class_id)
          : "Class not specified",
        from: item.date_from,
        to: item.date_to,
        status: item.status,
      });
    }
  }

  function edit(item?: Holiday) {
    setEditing(item ?? "new");
    setForm(
      item
        ? {
            date: item.date,
            name: item.name,
            type: item.type,
            scope: item.scope,
            class_id: item.class_id,
          }
        : {
            date: `${year}-01-01`,
            name: "",
            type: "admin",
            scope: "system",
            class_id: null,
          },
    );
    setFormError(null);
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!editing || busy) return;
    if (!form.date) {
      setFormError("Enter a valid date in DD-MM-YYYY format.");
      return;
    }
    if (!form.name.trim() || (form.scope === "class" && !form.class_id)) {
      setFormError("Enter a name and applicable class.");
      return;
    }
    setBusy(true);
    setFormError(null);
    const body = {
      ...form,
      name: form.name.trim(),
      class_id: form.scope === "system" ? null : form.class_id,
    };
    try {
      if (editing === "new") await holidayApi.create(body);
      else await holidayApi.update(editing.id, body);
      setEditing(null);
      holidays.refresh();
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : "Could not save holiday.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <AdminPageShell
      title="Holiday calendar"
      subtitle="View holidays and teacher leave by class."
      actions={<Button onClick={() => edit()}>Add holiday</Button>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
          Year
          <AppSelect
            aria-label="Holiday year"
            value={String(year)}
            onValueChange={(value) => setSelectedDay(`${value}-${month.slice(5)}-01`)}
            options={yearOptions}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
          Class
          <AppSelect
            aria-label="Class filter"
            value={classId}
            onValueChange={setClassId}
            options={[{ value: "", label: "All classes" }, ...classOptions]}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
          Kind
          <AppSelect
            aria-label="Kind filter"
            value={kind}
            onValueChange={(value) => setKind(value as CalendarKind)}
            options={KIND_OPTIONS}
          />
        </label>
      </div>
      {[
        { label: "holidays", source: holidays },
        { label: "teacher leave", source: leaves },
        { label: "classes", source: classSource },
      ].map(({ label, source }) =>
        source.error !== undefined ? (
          <div key={label} role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-700">
            <span>Could not load {label}.{source.error && ` ${source.error}`}</span>
            <Button size="sm" variant="outline" onClick={source.refresh}>Retry {label}</Button>
          </div>
        ) : null,
      )}
      <MonthCalendar
        month={month}
        currentYear={currentYear}
        selectedDay={selectedDay}
        entries={entries}
        loading={holidays.loading || leaves.loading}
        onMonthChange={(value) => setSelectedDay(`${value}-01`)}
        onSelectDay={setSelectedDay}
      />
      {kind !== "leave" && visibleHolidays.length > 0 && (
        <div className={`${ADMIN_CARD} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <caption className="p-4 text-left font-semibold">Holidays for {year}</caption>
            <thead className="border-b text-[#6F6F6F]">
              <tr>
                <th className="p-4">Date</th>
                <th>Name</th>
                <th>Scope</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleHolidays.map((item) => (
                <tr key={item.id} className="border-b last:border-0">
                  <td className="p-4 whitespace-nowrap">
                    <time dateTime={item.date}>{formatIsoDateForDisplay(item.date, "-")}</time>
                  </td>
                  <td>{item.name}</td>
                  <td>{holidayScope(item)}</td>
                  <td className="flex gap-2 p-4">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => edit(item)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDeleting(item);
                        setFormError(null);
                      }}
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal
        isOpen={editing !== null}
        onClose={busy ? () => {} : () => setEditing(null)}
        title={editing === "new" ? "Add holiday" : "Edit holiday"}
        widthClass="max-w-lg"
      >
        <form className="space-y-4" onSubmit={save}>
          <label className="block text-sm">
            Name
            <input
              aria-label="Holiday name"
              required
              maxLength={200}
              className={ADMIN_INPUT}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <div className="text-sm">
            <label htmlFor="holiday-date">Date</label>
            <DateInput
              id="holiday-date"
              aria-label="Holiday date"
              aria-describedby={formError && !form.date ? "holiday-form-error" : undefined}
              aria-invalid={formError && !form.date ? true : undefined}
              aria-required
              separator="-"
              strict
              inputMode="text"
              min="0001-01-01"
              max="9999-12-31"
              className={ADMIN_INPUT}
              value={form.date}
              onChange={(date) => {
                setForm((current) => ({ ...current, date }));
                if (date && !form.date) setFormError(null);
              }}
            />
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Type
            <AppSelect
              aria-label="Holiday type"
              value={form.type}
              onValueChange={(value) => setForm((current) => ({
                ...current,
                type: value as HolidayBody["type"],
              }))}
              options={TYPE_OPTIONS}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Scope
            <AppSelect
              aria-label="Holiday scope"
              value={form.scope}
              onValueChange={(value) => setForm((current) => ({
                ...current,
                scope: value as HolidayBody["scope"],
                class_id: null,
              }))}
              options={SCOPE_OPTIONS}
            />
          </label>
          {form.scope === "class" && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Class
              <AppSelect
                aria-label="Holiday class"
                required
                value={form.class_id ?? ""}
                placeholder="Select class"
                onValueChange={(value) => setForm((current) => ({
                  ...current,
                  class_id: value || null,
                }))}
                options={classOptions}
              />
            </label>
          )}
          {formError && (
            <p id="holiday-form-error" role="alert" className="text-sm text-red-700">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save holiday"}
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        isOpen={!!deleting}
        title="Delete this holiday?"
        description={
          <>
            <p>
              Remove {deleting?.name} from the calendar. Sessions will no longer
              show this holiday warning.
            </p>
            {formError && (
              <p role="alert" className="text-red-700">
                {formError}
              </p>
            )}
          </>
        }
        confirmLabel="Delete holiday"
        tone="danger"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await holidayApi.remove(deleting.id);
            setDeleting(null);
            holidays.refresh();
          } catch (cause) {
            setFormError(
              cause instanceof Error
                ? cause.message
                : "Could not delete holiday.",
            );
          }
        }}
      />
    </AdminPageShell>
  );
}
