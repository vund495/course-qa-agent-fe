// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { adminApi } from "@/lib/admin-api";
import { holidayApi, type Holiday } from "@/lib/holiday-api";
import { handoverApi, type LeaveRequest } from "@/lib/handover-api";
import AdminHolidaysPage from "./page";

vi.mock("@/lib/admin-api", () => ({ adminApi: { classes: vi.fn() } }));
vi.mock("@/lib/holiday-api", () => ({
  holidayApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock("@/lib/handover-api", async (original) => ({
  ...(await original<typeof import("@/lib/handover-api")>()),
  handoverApi: { listAdminLeaves: vi.fn() },
}));

const holiday: Holiday = {
  id: "holiday",
  date: "2026-04-26",
  name: "Founders' Day",
  scope: "system",
  type: "lunar",
  class_id: null,
  created_at: "2026-01-01T00:00:00Z",
};
const classHoliday: Holiday = {
  ...holiday,
  id: "class-holiday",
  name: "Class break",
  scope: "class",
  class_id: "class-a",
};
const leave: LeaveRequest = {
  id: "leave",
  trainer_id: "trainer",
  trainer_name: "Trainer A",
  class_id: "class-a",
  class_name: "Class A",
  date_from: "2026-04-26",
  date_to: "2026-04-27",
  reason_type: "sick_leave",
  reason_details: null,
  rejection_reason: null,
  target_trainer_id: null,
  target_trainer_name: null,
  reason: null,
  status: "accepted",
  responded_by: null,
  responded_at: null,
  created_at: "2026-04-01T00:00:00Z",
};

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    SVGGeometryElement: SVGElement,
    matchMedia: (media: string) => ({
      matches: true,
      media,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }),
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  HTMLElement.prototype.scrollIntoView ??= vi.fn();
  Element.prototype.getAnimations ??= () => [];
  Element.prototype.animate ??= () => ({
    finished: Promise.resolve(),
    cancel() {},
    finish() {},
  }) as unknown as Animation;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-04-26T05:00:00Z"));
  vi.resetAllMocks();
  vi.mocked(adminApi.classes).mockResolvedValue(["a", "b"].map((letter) => ({
    id: `class-${letter}`, code: letter.toUpperCase(), trainer_id: null,
    trainer_name: null, credits: 1, student_count: 0, document_count: 0, ticket_count: 0,
  })));
  vi.mocked(holidayApi.list).mockResolvedValue([holiday, classHoliday]);
  vi.mocked(holidayApi.create).mockResolvedValue(holiday);
  vi.mocked(holidayApi.update).mockResolvedValue(holiday);
  vi.mocked(holidayApi.remove).mockResolvedValue(undefined);
  vi.mocked(handoverApi.listAdminLeaves).mockResolvedValue([
    leave,
    { ...leave, id: "pending", status: "pending", trainer_name: "Trainer Pending" },
    { ...leave, id: "legacy", status: "rejected", class_id: null, class_name: null },
  ]);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

function find<T extends HTMLElement>(selector: string): T {
  const element = host.querySelector<T>(selector);
  expect(element, selector).toBeTruthy();
  return element!;
}

async function click(label: string, scope: ParentNode = host) {
  const button = [...scope.querySelectorAll("button")].find(
    (item) => item.getAttribute("aria-label") === label || item.textContent?.trim() === label,
  );
  expect(button, label).toBeTruthy();
  await act(async () => button!.click());
}

async function openSelect(label: string) {
  await click(label);
  const listbox = document.querySelector('[role="listbox"][data-state="open"]');
  expect(listbox, label).toBeTruthy();
  return [...listbox!.querySelectorAll<HTMLElement>('[role="option"]')];
}

async function select(label: string, value: string) {
  const option = (await openSelect(label)).find((item) => item.textContent?.trim() === value);
  expect(option, value).toBeTruthy();
  await act(async () => option!.click());
}

async function enter(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event(input.type === "date" ? "change" : "input", { bubbles: true }));
  });
}

const detail = () => find('[aria-label="Selected day"]');

it("combines holidays and leave, including overflow, with class and kind filters", async () => {
  await act(async () => root.render(<AdminHolidaysPage />));
  expect(host.textContent).toContain("April 2026");
  expect(find('button[aria-label="26-04-2026"]').textContent).toContain("+3 more");
  for (const text of ["26-04-2026", holiday.name, classHoliday.name, "Class A", "Approved", "Pending", "Rejected", "Class not specified"]) {
    expect(detail().textContent).toContain(text);
  }

  await click("27-04-2026");
  expect(detail().textContent).toContain("Trainer A");
  expect(detail().textContent).not.toContain(holiday.name);

  await click("26-04-2026");
  await select("Class filter", "B");
  expect(detail().textContent).toContain(holiday.name);
  expect(detail().textContent).not.toMatch(/Class break|Trainer A|Class not specified/);

  await select("Class filter", "A");
  await select("Kind filter", "Teacher leave");
  expect(detail().textContent).toContain("Approved");
  expect(detail().textContent).not.toMatch(/Founders' Day|Rejected/);
});

it("keeps holidays visible when leave fails and retries only leave", async () => {
  vi.mocked(handoverApi.listAdminLeaves).mockRejectedValueOnce(new Error("Unavailable"));
  await act(async () => root.render(<AdminHolidaysPage />));
  expect(detail().textContent).toContain(holiday.name);
  await click("Retry teacher leave");
  expect(detail().textContent).toContain("Approved");
  expect(holidayApi.list).toHaveBeenCalledTimes(1);
});

it("shows New Year leave and ignores a previous year's late response", async () => {
  vi.setSystemTime(new Date("2026-12-31T05:00:00Z"));
  let resolveOld!: (rows: LeaveRequest[]) => void;
  const crossYear = { ...leave, date_from: "2026-12-31", date_to: "2027-01-02" };
  vi.mocked(handoverApi.listAdminLeaves)
    .mockReturnValueOnce(new Promise((resolve) => { resolveOld = resolve; }))
    .mockResolvedValueOnce([crossYear]);
  await act(async () => root.render(<AdminHolidaysPage />));
  await click("Next month");
  expect(host.textContent).toContain("January 2027");
  expect(handoverApi.listAdminLeaves).toHaveBeenLastCalledWith(undefined, 2027);
  expect(detail().textContent).toContain("Approved");
  await act(async () => resolveOld([{ ...crossYear, trainer_name: "Old response" }]));
  await click("02-01-2027");
  expect(detail().textContent).toContain("Trainer A");
  expect(detail().textContent).not.toContain("Old response");
  await select("Holiday year", "2025");
  expect(host.textContent).toContain("January 2025");
  expect(holidayApi.list).toHaveBeenLastCalledWith(2025);
});

it("uses day-month-year for add and edit, rejects invalid drafts, and submits Gregorian ISO", async () => {
  await act(async () => root.render(<AdminHolidaysPage />));
  expect(find("table time").textContent).toBe("26-04-2026");
  await click("Add holiday");
  const date = () => find<HTMLInputElement>('input[aria-label="Holiday date"]');
  await enter(find('input[aria-label="Holiday name"]'), "New holiday");
  const type = find('button[aria-label="Holiday type"]');
  expect(type.textContent).toBe("Custom");
  const options = await openSelect("Holiday type");
  expect(options.map((option) => option.textContent)).toEqual(["Custom", "Solar calendar", "Lunar calendar"]);
  await act(async () => options[2].click());
  await enter(date(), "26-04-2026");
  expect(date().value).toBe("26-04-2026");
  await act(async () => date().focus());
  await enter(date(), "31-04-2026");
  await act(async () => date().blur());
  expect(date().value).toBe("31-04-2026");
  await click("Save holiday");
  expect(holidayApi.create).not.toHaveBeenCalled();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("DD-MM-YYYY");
  await enter(date(), "26-04-2026");
  await click("Save holiday");
  expect(holidayApi.create).toHaveBeenCalledWith({
    date: "2026-04-26", name: "New holiday", type: "lunar", scope: "system", class_id: null,
  });

  const row = find("tbody tr");
  await click("Edit", row);
  expect(date().value).toBe("26-04-2026");
  expect(find('button[aria-label="Holiday type"]').textContent).toBe("Lunar calendar");
  await enter(find('input[aria-label="Holiday name"]'), "Updated holiday");
  await enter(find('input[type="date"]'), "2026-04-27");
  expect(date().value).toBe("27-04-2026");
  await click("Save holiday");
  expect(holidayApi.update).toHaveBeenCalledWith(holiday.id, expect.objectContaining({
    date: "2026-04-27", name: "Updated holiday", type: "lunar",
  }));
  expect(holidayApi.list).toHaveBeenCalledTimes(3);
  expect(handoverApi.listAdminLeaves).toHaveBeenCalledTimes(1);

  await click("Delete", find("tbody tr"));
  expect(holidayApi.remove).not.toHaveBeenCalled();
  await click("Delete holiday");
  expect(holidayApi.remove).toHaveBeenCalledWith(holiday.id);
});

it("offers three years and stops month navigation at the edges", async () => {
  vi.setSystemTime(new Date("2026-12-31T05:00:00Z"));
  await act(async () => root.render(<AdminHolidaysPage />));
  const options = await openSelect("Holiday year");
  expect(options.map((option) => option.textContent)).toEqual(["2025", "2026", "2027"]);
  await act(async () => options[2].click());
  expect(find<HTMLButtonElement>('button[aria-label="Next month"]').disabled).toBe(true);
  await select("Holiday year", "2025");
  for (let i = 0; i < 11; i++) await click("Previous month");
  expect(host.textContent).toContain("January 2025");
  expect(find<HTMLButtonElement>('button[aria-label="Previous month"]').disabled).toBe(true);
});
