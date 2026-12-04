"use client";

import * as React from "react";
import { ChevronRight, MessageSquare } from "lucide-react";
import { TicketCitations } from './ticket-citations';
import { TicketAgentAnswer } from './ticket-agent-answer';
import { TicketsInboxLayout } from "@/components/shared/TicketsInboxLayout";
import { AppSelect, type AppSelectOption } from "@/components/ui/app-select";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { studentApi, type StudentClass } from "@/lib/student-api";
import { cn } from "@/lib/utils";
import {
  addTicketReply,
  getStudentTicket,
  listMyTickets,
  markTicketSeen,
  reopenTicket,
  resolveTicket,
  TICKET_LIST_PAGE_SIZE,
  type Ticket,
  type TicketList,
  type TicketInboxItem,
} from "./api";
import {
  ArchivedClassBadge,
  formatTicketDate,
  getTicketStatusTheme,
  TicketStatusBadge,
} from "./ticket-status-badge";
import { hasUnreadReply, latestUnreadReply } from "./unread-replies";
import { useTicketNotifications } from "./ticket-notifications";
import { type PendingTicketAttachment } from "./ticket-attachment-composer";
import { TicketReplyPanel } from "./ticket-reply-panel";
import { TicketThread, type TicketThreadEntry } from "./ticket-thread";

const FILTERS = [
  { id: "OPEN", label: "Open" },
  { id: "ANSWERED", label: "Answered" },
  { id: "RESOLVED", label: "Resolved" },
  { id: "EXPIRED", label: "Expired" },
  { id: "all", label: "All" },
];

export function StudentTickets() {
  const [classes, setClasses] = React.useState<StudentClass[]>([]);
  const [classId, setClassId] = React.useState("");
  const [filter, setFilter] = React.useState<Ticket["status"] | "all">("all");
  const [page, setPage] = React.useState(1);
  const [data, setData] = React.useState<TicketList | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [retry, setRetry] = React.useState(0);
  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("ticket_id"),
  );
  const [linkedTicket, setLinkedTicket] = React.useState<TicketInboxItem | null>(null);
  const notifications = useTicketNotifications();
  const markedReply = React.useRef<string | null>(null);
  const [followUp, setFollowUp] = React.useState("");
  const [pendingAttachments, setPendingAttachments] = React.useState<PendingTicketAttachment[]>([]);
  const [replyBusy, setReplyBusy] = React.useState(false);
  const [replyError, setReplyError] = React.useState<string | null>(null);
  const [actionBusy, setActionBusy] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  // Who closed the ticket during this session; unknown after a reload, and an
  // invented name would be worse than none.
  const [resolvedBy, setResolvedBy] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    studentApi
      .classes()
      .then((result) => {
        if (!cancelled) {
          setClasses(result);
          // Archived classes disappear from the picker, so fall back to all
          // classes if the URL still points at one.
          setClassId((current) =>
            result.some((item) => item.id === current && item.status !== "ARCHIVED")
              ? current
              : "",
          );
        }
      })
      .catch(() => {
        // The class filter falls back to the class in the URL.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    listMyTickets({
      class_id: classId || undefined,
      status: filter === "all" ? undefined : filter,
      page,
    })
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Could not load your tickets.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [classId, filter, page, retry, notifications?.newReplyVersion]);

  // Keep the page fresh while the student waits for a teacher reply.
  React.useEffect(() => {
    const timer = window.setInterval(() => setRetry((value) => value + 1), 20000);
    return () => window.clearInterval(timer);
  }, []);

  function clearPendingAttachments() {
    setPendingAttachments((current) => {
      current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
      return [];
    });
  }

  React.useEffect(() => {
    const handlePopState = () => {
      const param = new URLSearchParams(window.location.search).get("ticket_id");
      setSelectedId(param);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const openTicket = React.useCallback((ticketId: string) => {
    setSelectedId(ticketId);
    setResolvedBy(null);
    setFollowUp("");
    clearPendingAttachments();
    setReplyError(null);
    setActionError(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("ticket_id", ticketId);
      window.history.pushState({}, "", url.toString());
    }
  }, []);

  const backToList = React.useCallback(() => {
    setSelectedId(null);
    setLinkedTicket(null);
    setResolvedBy(null);
    setFollowUp("");
    clearPendingAttachments();
    setReplyError(null);
    setActionError(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("ticket_id");
      window.history.pushState({}, "", url.toString());
    }
  }, []);

  function startRequest({ soft = false }: { soft?: boolean } = {}) {
    // Keep the current rows on screen while a filter/class/page request is in
    // flight so the list does not flash a skeleton.
    if (!soft) setLoading(true);
    setError(null);
    setSelectedId(null);
    setLinkedTicket(null);
    setResolvedBy(null);
    setFollowUp("");
    clearPendingAttachments();
    setReplyError(null);
    setActionError(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("ticket_id");
      window.history.pushState({}, "", url.toString());
    }
  }

  const query = search.trim().toLowerCase();
  const visible = error
    ? []
    : (data?.items ?? []).filter(
        (ticket) =>
          !query ||
          [ticket.id, ticket.question, ticket.class_code].some((value) =>
            value.toLowerCase().includes(query),
          ),
      );
  React.useEffect(() => {
    if (!selectedId || !data || data.items.some((ticket) => ticket.id === selectedId)) return;
    let cancelled = false;
    void getStudentTicket(selectedId).then((ticket) => {
      if (cancelled) return;
      const clazz = classes.find((item) => item.id === ticket.class_id);
      setLinkedTicket({ ...ticket, student_name: "", class_name: clazz?.name ?? "", class_code: clazz?.code ?? "", class_status: clazz?.status ?? "ACTIVE" });
    }).catch(() => { if (!cancelled) setLinkedTicket(null); });
    return () => { cancelled = true; };
  }, [selectedId, data, classes]);
  const selected = selectedId
    ? visible.find((ticket) => ticket.id === selectedId) ?? (linkedTicket?.id === selectedId ? linkedTicket : undefined)
    : undefined;
  const unreadReply = selected ? latestUnreadReply(selected) : undefined;
  React.useEffect(() => {
    if (!selected || !unreadReply || markedReply.current === unreadReply.id) return;
    markedReply.current = unreadReply.id;
    void markTicketSeen(selected.id).then(() => {
      setRetry((value) => value + 1);
      void notifications?.refresh();
    }).catch(() => { markedReply.current = null; });
  }, [selected, unreadReply, notifications]);
  const totalPages = Math.max(
    1,
    Math.ceil((data?.total ?? 0) / (data?.page_size ?? TICKET_LIST_PAGE_SIZE)),
  );
  // Same clamp as the trainer inbox: never leave the reader on a page the
  // server no longer has.
  React.useEffect(() => {
    if (!data || page <= totalPages) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clamp once the server reports a smaller total
    setPage(totalPages);
  }, [data, page, totalPages]);
  const classSelectOptions: AppSelectOption[] = [
    { value: "", label: "All my classes" },
    ...classes
      .filter((item) => item.status !== "ARCHIVED")
      .map((item) => ({
        value: item.id,
        label: `${item.code} · ${item.name}`,
      })),
  ];
  // Archived classes never appear in the picker.
  const classSelectValue = classSelectOptions.some((item) => item.value === classId)
    ? classId
    : "";

  const studentName = selected?.student_name?.trim() || "You";
  const teacherName =
    selected?.owner_trainer_name?.trim() ||
    selected?.escalated_to_name?.trim() ||
    "Support teacher";

  async function updateStatus(action: "resolve" | "reopen") {
    if (!selected) return;
    setActionBusy(true);
    setActionError(null);
    try {
      if (action === "resolve") {
        await resolveTicket(selected.id);
        setResolvedBy(studentName);
      } else {
        await reopenTicket(selected.id);
        setResolvedBy(null);
      }
      // Keep the ticket in view after its status changes.
      if (filter !== "all") {
        setFilter(action === "resolve" ? "RESOLVED" : "ANSWERED");
        setPage(1);
      }
      setRetry((value) => value + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not update the ticket.");
    } finally {
      setActionBusy(false);
    }
  }

  async function sendFollowUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const message = followUp.trim();
    const attachmentIds = pendingAttachments.map((item) => item.id);
    if (!message && attachmentIds.length === 0) return;
    setReplyBusy(true);
    setReplyError(null);
    try {
      await addTicketReply(selected.id, message, attachmentIds);
      setFollowUp("");
      clearPendingAttachments();
      // A follow-up puts the ticket back in the teacher queue.
      if (filter === "ANSWERED") {
        setFilter("OPEN");
        setPage(1);
      }
      setRetry((value) => value + 1);
    } catch (cause) {
      setReplyError(cause instanceof Error ? cause.message : "Could not send your message.");
    } finally {
      setReplyBusy(false);
    }
  }

  const threadEntries: TicketThreadEntry[] = selected
    ? [
        {
          id: `ticket-${selected.id}`,
          authorName: studentName,
          createdAt: selected.created_at,
          message: selected.question,
          tone: "requester",
        },
        ...selected.replies.map((item) => {
          const fromStudent = item.user_id === selected.student_id;
          return {
            id: item.id,
            authorName:
              item.author_name?.trim() || (fromStudent ? studentName : teacherName),
            createdAt: item.created_at,
            message: item.message,
            attachments: item.attachments,
            tone: fromStudent ? ("requester" as const) : ("staff" as const),
          };
        }),
      ]
    : [];

  const leftContent = (
    <>
      {loading ? (
        <div role="status" aria-label="Loading tickets" aria-busy="true" className="space-y-3 p-4">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-24 animate-pulse rounded-lg bg-[#F7F7F7]" />
          ))}
        </div>
      ) : error ? (
        <div className="space-y-3 p-4">
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              startRequest();
              setRetry((value) => value + 1);
            }}
          >
            Retry
          </Button>
        </div>
      ) : visible.length === 0 ? (
        <div className="p-5 text-sm text-[#6F6F6F]">
          <p className="font-medium text-[#111111]">No tickets here yet.</p>
          <p className="mt-1 leading-relaxed">
            Open Q&amp;A Chat, select part of a completed AI answer, then choose
            <span className="font-medium text-[#111111]"> “Ask my teacher”</span>.
          </p>
        </div>
      ) : (
        visible.map((ticket) => (
          <button
            key={ticket.id}
            type="button"
            aria-pressed={selected?.id === ticket.id}
            onClick={() => openTicket(ticket.id)}
            className="group flex w-full flex-col gap-2.5 border-b border-[#F0F0F0] px-5 py-4 text-left transition-colors hover:bg-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-[-2px] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <TicketStatusBadge status={ticket.status} />
                {hasUnreadReply(ticket) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                    New reply
                  </span>
                )}
                <span className="text-xs font-semibold text-[#444444]">
                  {ticket.class_code}
                </span>
                {ticket.class_status === "ARCHIVED" ? (
                  <ArchivedClassBadge />
                ) : null}
                <span className="text-xs text-[#8A8A8A]">·</span>
                <time dateTime={ticket.created_at} className="text-xs text-[#8A8A8A]">
                  {formatTicketDate(ticket.created_at)}
                </time>
              </div>

              <div className="line-clamp-2 break-words text-[14.5px] font-medium text-[#111111] transition-colors group-hover:text-blue-600">
                {ticket.question}
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 pt-1 sm:justify-end sm:pt-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F0F0] px-2.5 py-1 text-xs font-medium text-[#555555]">
                <MessageSquare className="h-3.5 w-3.5 text-[#666666]" />
                <span>
                  {ticket.replies.length} {ticket.replies.length === 1 ? "message" : "messages"}
                </span>
              </span>
              <span className="flex items-center gap-1 text-xs font-medium text-[#2563EB] opacity-80 transition-all group-hover:translate-x-0.5 group-hover:opacity-100">
                <span>View conversation</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            </div>
          </button>
        ))
      )}
    </>
  );

  // Only pin a pager when there is something to page through; a single page of
  // tickets keeps the list full-height instead of reserving a dead footer.
  const leftFooter =
    !loading && !error && data && data.total > 0 && totalPages > 1 ? (
      <Pagination
        compact
        page={page}
        pageCount={totalPages}
        total={data.total}
        itemLabel={data.total === 1 ? "ticket" : "tickets"}
        onChange={(next) => {
          if (next === page) return;
          startRequest({ soft: true });
          setPage(next);
        }}
      />
    ) : undefined;

  return (
    <TicketsInboxLayout
      title="My Tickets"
      subtitle="Questions you sent to your teacher. Replies and status updates appear here."
      titleBadge={
        !loading && !error && data ? (
          <span className="text-xs text-[#DEE8F2]">
            {data.total} {data.total === 1 ? "ticket" : "tickets"}
          </span>
        ) : undefined
      }
      headerActions={
        <label
          htmlFor="student-ticket-class"
          className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-[#DEE8F2]"
        >
          Class
          <AppSelect
            id="student-ticket-class"
            value={classSelectValue}
            onValueChange={(value) => {
              startRequest({ soft: true });
              setClassId(value);
              setPage(1);
            }}
            options={classSelectOptions}
            placeholder="All my classes"
            aria-label="Filter tickets by class"
            size="sm"
            triggerClassName="w-[520px] max-w-full"
            contentClassName="w-[var(--radix-select-trigger-width)] min-w-0"
            renderValue={(option) =>
              option ? (
                <span className="flex min-w-0 items-center gap-2">
                  <span className="whitespace-nowrap">{option.label}</span>
                  {option.description ? (
                    <span className="shrink-0 text-[11px] font-normal text-[#6F6F6F]">
                      {option.description}
                    </span>
                  ) : null}
                </span>
              ) : undefined
            }
          />
        </label>
      }
      searchValue={search}
      searchPlaceholder="Search your tickets"
      onSearchChange={setSearch}
      filters={FILTERS}
      activeFilter={filter}
      onFilterChange={(value) => {
        if (value === filter) return;
        startRequest({ soft: true });
        setFilter(value as Ticket["status"] | "all");
        setPage(1);
      }}
      isDetailOpen={Boolean(selectedId)}
      onBackToList={backToList}
      backToListLabel="Back to tickets list"
      leftListContent={leftContent}
      leftFooter={leftFooter}
      rightDetailContent={
        loading && selectedId ? (
          <div className="space-y-4 p-6">
            <div className="h-8 w-1/3 animate-pulse rounded bg-[#F0F0F0]" />
            <div className="h-32 w-full animate-pulse rounded bg-[#F0F0F0]" />
          </div>
        ) : selected ? (
          <article className="flex h-full min-h-0 flex-col">
            <header
              className={cn(
                "border-b px-5 py-4",
                getTicketStatusTheme(selected.status).headerClassName,
              )}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <TicketStatusBadge status={selected.status} />
                <span className="text-xs text-[#5A5A5A]">
                  {selected.class_code} · {selected.class_name}
                </span>
                {selected.class_status === "ARCHIVED" && <ArchivedClassBadge />}
                <time
                  dateTime={selected.created_at}
                  className="text-xs text-[#6F6F6F]"
                >
                  {formatTicketDate(selected.created_at)}
                </time>
                <span className="ml-auto break-all font-mono text-[10px] text-[#6F6F6F]">
                  Ticket {selected.id}
                </span>
              </div>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
              {selected.original_question && (
                <section className="space-y-1.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#6F6F6F]">
                    Your original question
                  </h3>
                  <p className="whitespace-pre-wrap break-words rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-sm text-[#333333]">
                    {selected.original_question}
                  </p>
                </section>
              )}

              <TicketCitations citations={selected.citations} />
              {selected.agent_answer && (
                <section className="space-y-1.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#6F6F6F]">
                    AI answer you asked about
                  </h3>
                  <TicketAgentAnswer content={selected.agent_answer} sourceMessageId={selected.source_message_id} />
                </section>
              )}

              <section className="space-y-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#6F6F6F]">
                  Conversation
                </h3>
                <TicketThread
                  entries={threadEntries}
                  closed={selected.status === "RESOLVED"}
                  closedBy={resolvedBy}
                  emptyText="No messages yet. Your teacher will reply here."
                />

                {(selected.status === "OPEN" || selected.status === "ANSWERED") && (
                  <TicketReplyPanel
                    ticketId={selected.id}
                    value={followUp}
                    onChange={setFollowUp}
                    pendingAttachments={pendingAttachments}
                    onAttachmentsChange={setPendingAttachments}
                    busy={replyBusy}
                    error={replyError}
                    submitLabel="Send follow-up"
                    onSubmit={sendFollowUp}
                  />
                )}
              </section>
            </div>

            <footer className="border-t border-[#E5E5E5] bg-white px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#6F6F6F]">
                  {selected.status === "OPEN" && "Waiting for your teacher to reply."}
                  {selected.status === "ANSWERED" &&
                    "Your teacher replied. Add a follow-up below or confirm it is resolved."}
                  {selected.status === "RESOLVED" && "This ticket is marked as resolved."}
                  {selected.status === "EXPIRED" &&
                    "This ticket expired after seven days without an answer."}
                </p>
                <div className="flex items-center gap-2">
                  {selected.status === "ANSWERED" && (
                    <Button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void updateStatus("resolve")}
                    >
                      {actionBusy ? "Saving…" : "Confirm resolved"}
                    </Button>
                  )}
                  {selected.status === "RESOLVED" && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={actionBusy}
                      onClick={() => void updateStatus("reopen")}
                    >
                      {actionBusy ? "Saving…" : "Reopen ticket"}
                    </Button>
                  )}
                </div>
              </div>
              {actionError && (
                <p role="alert" className="mt-2 text-sm text-red-700">
                  {actionError}
                </p>
              )}
            </footer>
          </article>
        ) : (
          <div className="space-y-3 p-8 text-center">
            <p className="text-sm text-[#6F6F6F]">Ticket not found or no longer available.</p>
            <Button variant="outline" size="sm" onClick={backToList}>
              Back to ticket list
            </Button>
          </div>
        )
      }
    />
  );
}
