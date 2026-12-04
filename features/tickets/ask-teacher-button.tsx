'use client';

import * as React from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppSelect } from '@/components/ui/app-select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { studentApi, type StudentClass } from '@/lib/student-api';
import { cn } from '@/lib/utils';
import { createAnswerTicket } from './api';
import type { ChatCitation } from '@/lib/sse';
import { CitationChip } from '@/features/citations/citation-chip';
import { citationKey } from '@/lib/citations';
import { TicketCitations } from './ticket-citations';
import { TicketAgentAnswer } from './ticket-agent-answer';
import { MarkdownContent } from '@/components/shared/MarkdownContent';
import { addTicketReply, createTicket, getStudentTicket, reopenTicket, resolveTicket, type Ticket, type TicketReply } from './api';
import { TicketAttachmentComposer, type PendingTicketAttachment } from './ticket-attachment-composer';
import { TicketAttachmentList } from './ticket-attachment-list';
import { formatTicketDate } from './ticket-status-badge';

export const TICKET_CATEGORY_OPTIONS = [
  { value: "theory", label: "Theory & Concepts" },
  { value: "exercises", label: "Code & Practice" },
  { value: "debugging", label: "Errors & Debugging" },
  { value: "materials", label: "Lecture Notes & Materials" },
  { value: "enrichment", label: "Extended Knowledge" },
  { value: "others", label: "Others" },
];

export function AskTeacherButton({
  classId,
  question,
  selection,
  feedbackContext,
}: {
  classId: string;
  question: string;
  selection?: { text: string; left: number; top: number };
  feedbackContext?: { messageId: string; answer: string; citations: ChatCitation[]; ticketId?: string | null; onCreated?: (ticketId: string) => void };
}) {
  const [open, setOpen] = React.useState(false);
  const [classes, setClasses] = React.useState<StudentClass[]>([]);
  const [selectedClassId, setSelectedClassId] = React.useState(feedbackContext ? classId : '');
  const [selectedCategory, setSelectedCategory] = React.useState('');
  const [studentQuestion, setStudentQuestion] = React.useState('');
  const [agentAnswer, setAgentAnswer] = React.useState('');
  const [ticket, setTicket] = React.useState<Ticket | null>(null);
  const [replies, setReplies] = React.useState<TicketReply[]>([]);
  const [followUp, setFollowUp] = React.useState('');
  const [pendingAttachments, setPendingAttachments] = React.useState<PendingTicketAttachment[]>([]);
  const [loadingClasses, setLoadingClasses] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const submitLock = React.useRef(false);
  const questionTextareaRef = React.useRef<HTMLTextAreaElement>(null);
  const followUpTextareaRef = React.useRef<HTMLTextAreaElement>(null);
  const feedbackMode = Boolean(feedbackContext);

  const autoResizeTextarea = React.useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 88)}px`;
  }, []);

  React.useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => {
        autoResizeTextarea(questionTextareaRef.current);
        autoResizeTextarea(followUpTextareaRef.current);
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [open, studentQuestion, followUp, autoResizeTextarea]);

  React.useEffect(() => {
    if (!open || ticket) return;
    let cancelled = false;
    studentApi.classes()
      .then((result) => {
        if (cancelled) return;
        const available = result.filter((item) => item.status !== "ARCHIVED");
        setClasses(available);
        const initial = available.some((item) => item.id === classId) ? classId : '';
        setSelectedClassId(feedbackMode ? classId : initial);
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not load your classes.');
      })
      .finally(() => {
        if (!cancelled) setLoadingClasses(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, classId, ticket, feedbackMode]);

  const activeTicketId = ticket?.id ?? feedbackContext?.ticketId;
  React.useEffect(() => {
    if (!open || !activeTicketId) return;
    let cancelled = false;
    const refresh = async () => {
      try {
        const current = await getStudentTicket(activeTicketId);
        if (!cancelled) {
          setTicket(current);
          setReplies(current.replies);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not load the ticket.');
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 8000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [open, activeTicketId]);

  async function submitTicket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || !selectedClassId || (!feedbackContext && !studentQuestion.trim())) return;
    submitLock.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const created = feedbackContext
        ? (selectedCategory
            ? await createAnswerTicket(feedbackContext.messageId, studentQuestion.trim(), selectedCategory)
            : await createAnswerTicket(feedbackContext.messageId, studentQuestion.trim()))
        : await createTicket({
            class_id: selectedClassId,
            question: studentQuestion.trim(),
            original_question: question,
            agent_answer: agentAnswer,
            ...(selectedCategory ? { category: selectedCategory } : {}),
          });
      setTicket(created);
      feedbackContext?.onCreated?.(created.id);
      setReplies([]);
      setStudentQuestion('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the ticket.');
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  async function submitFollowUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticket) return;
    const message = followUp.trim();
    const attachmentIds = pendingAttachments.map((item) => item.id);
    if (!message && attachmentIds.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const saved = await addTicketReply(ticket.id, message, attachmentIds);
      setReplies((current) => [...current, saved]);
      setTicket((current) =>
        current && current.status === 'ANSWERED' ? { ...current, status: 'OPEN' } : current,
      );
      setFollowUp('');
      pendingAttachments.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
      setPendingAttachments([]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not add your message.');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmResolved() {
    if (!ticket) return;
    setSubmitting(true);
    setError(null);
    try {
      setTicket(await resolveTicket(ticket.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not confirm resolution.');
    } finally {
      setSubmitting(false);
    }
  }

  async function reopenResolved() {
    if (!ticket) return;
    setSubmitting(true);
    setError(null);
    try {
      setTicket(await reopenTicket(ticket.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reopen the ticket.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {(selection || feedbackContext) && !open && <Button
        type="button"
        variant="ghost"
        size="sm"
        className={feedbackContext ? 'h-7 text-xs' : 'fixed z-[60] h-7 gap-1.5 bg-white px-2 text-xs text-[#5A5A5A] shadow-md'}
        style={feedbackContext ? undefined : { left: selection?.left, top: selection?.top }}
        aria-haspopup="dialog"
        data-ask-teacher-action
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={() => {
          if (!ticket) {
            setAgentAnswer(feedbackContext?.answer ?? selection?.text ?? '');
            setStudentQuestion('');
          }
          setFollowUp('');
          if (!ticket) {
            setClasses([]);
            setSelectedClassId(feedbackContext ? classId : '');
          }
          setError(null);
          setLoadingClasses(!ticket);
          setOpen(true);
        }}
      >
        <MessageSquarePlus aria-hidden="true" />
        {activeTicketId ? 'Open ticket' : 'Ask my teacher'}
      </Button>}
      <Dialog open={open} onOpenChange={(value) => { if (!submitting) setOpen(value); }}>
        <DialogContent className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden sm:max-w-3xl">
          {ticket ? (
            <>
              <DialogHeader>
                <DialogTitle>Ticket created</DialogTitle>
                <DialogDescription>
                  Ticket ID: <span className="font-mono">{ticket.id}</span>
                  <span className="block">Status: {ticket.status} · Class: {classes.find((item) => item.id === ticket.class_id)?.code ?? ticket.class_id}{ticket.category ? ` · Category: ${TICKET_CATEGORY_OPTIONS.find((c) => c.value === ticket.category)?.label ?? ticket.category}` : ''}</span>
                </DialogDescription>
              </DialogHeader>
              <div className="max-h-56 min-w-0 max-w-full space-y-3 overflow-x-hidden overflow-y-auto rounded-md border border-[#E5E5E5] p-3 text-sm">
                <TicketCitations citations={ticket.citations} />
                {ticket.original_question && <p className="break-words whitespace-pre-wrap [overflow-wrap:anywhere]">{ticket.original_question}</p>}
                {ticket.agent_answer && <div className="space-y-1">
                  <p className="text-xs font-medium text-[#777]">Agent answer</p>
                  <TicketAgentAnswer
                    content={ticket.agent_answer}
                    sourceMessageId={ticket.source_message_id}
                    className="max-h-40"
                  />
                </div>}
                <p className="break-words font-medium [overflow-wrap:anywhere]">{ticket.question}</p>
                {replies.map((item) => {
                  const fromStudent = item.user_id === ticket.student_id;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'w-fit max-w-[85%] py-1 text-sm',
                        fromStudent && 'ml-auto',
                      )}
                    >
                      <p
                        className={cn(
                          'mb-0.5 text-[11px] font-semibold',
                          fromStudent ? 'text-[#8A8A8A]' : 'text-[#4472A8]',
                        )}
                      >
                        {fromStudent ? 'You' : 'Teacher'}
                      </p>
                      {item.message && (
                        <p className="whitespace-pre-wrap break-words text-[#111111]">{item.message}</p>
                      )}
                      <TicketAttachmentList
                        attachments={item.attachments}
                        align={fromStudent ? 'end' : 'start'}
                        compact
                      />
                      <time dateTime={item.created_at} className="mt-0.5 block text-[10px] text-[#9A9A9A]">
                        {formatTicketDate(item.created_at)}
                      </time>
                    </div>
                  );
                })}
              </div>
              {ticket.status === 'ANSWERED' && <p className="text-sm">Your teacher has replied. Ask a follow-up below or confirm that your question is resolved.</p>}
              {(ticket.status === 'OPEN' || ticket.status === 'ANSWERED') && <form onSubmit={submitFollowUp} className="space-y-3">
                <label className="block space-y-1.5 text-sm font-medium" htmlFor={`ticket-follow-up-${ticket.id}`}>
                  Add details or a follow-up
                  <textarea
                    id={`ticket-follow-up-${ticket.id}`}
                    ref={followUpTextareaRef}
                    value={followUp}
                    onChange={(event) => {
                      setFollowUp(event.target.value);
                      autoResizeTextarea(event.target);
                    }}
                    maxLength={10000}
                    className="w-full resize-none overflow-hidden rounded-md border border-[#DADADA] bg-white px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    style={{ minHeight: '88px' }}
                  />
                </label>
                <TicketAttachmentComposer
                  ticketId={ticket.id}
                  value={pendingAttachments}
                  onChange={setPendingAttachments}
                  disabled={submitting}
                  compact
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Close</Button>
                  {ticket.status === 'ANSWERED' && (
                    <Button type="button" variant="outline" disabled={submitting} onClick={confirmResolved}>
                      {submitting ? 'Saving…' : 'Confirm resolved'}
                    </Button>
                  )}
                  <Button type="submit" disabled={submitting || (!followUp.trim() && pendingAttachments.length === 0)}>
                    {submitting ? 'Sending…' : 'Send follow-up'}
                  </Button>
                </DialogFooter>
              </form>}
              {ticket.status === 'EXPIRED' && <p className="text-sm text-[#6F6F6F]">This ticket expired after seven days without an answer.</p>}
              {ticket.status === 'RESOLVED' && <>
                <p className="text-sm text-[#6F6F6F]">This ticket is marked as resolved.</p>
                <Button type="button" variant="outline" disabled={submitting} onClick={reopenResolved}>
                  {submitting ? 'Saving…' : 'Reopen ticket'}
                </Button>
              </>}
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            </>
          ) : activeTicketId ? (
            <><DialogHeader><DialogTitle>Open ticket</DialogTitle><DialogDescription>Loading ticket…</DialogDescription></DialogHeader>
              {error && <p role="alert">{error}</p>}
              <Button onClick={() => { setOpen(false); }}>Close</Button></>
          ) : (
            <form onSubmit={submitTicket} className="flex max-h-[calc(90dvh-2rem)] min-h-0 min-w-0 flex-col gap-4 overflow-hidden">
              <div data-testid="ticket-form-scroll" className="min-h-0 min-w-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto pr-2">
                <DialogHeader>
                  <DialogTitle>Ask my teacher</DialogTitle>
                  <DialogDescription>
                    This creates a ticket for your teacher. You can add more details after it is created.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-sm font-medium" htmlFor="ticket-class">
                    Class
                    <AppSelect
                      id="ticket-class"
                      value={selectedClassId}
                      onValueChange={setSelectedClassId}
                      options={classes.map((item) => ({
                        value: item.id,
                        label: `${item.code} · ${item.name}`,
                      }))}
                      placeholder={
                        loadingClasses
                          ? 'Loading classes…'
                          : classes.length === 0
                            ? 'No active classes'
                            : 'Select a class'
                      }
                      disabled={Boolean(feedbackContext) || loadingClasses || classes.length === 0}
                      aria-label="Class"
                      triggerClassName="w-full"
                    />
                  </label>
                  <label className="block space-y-1.5 text-sm font-medium" htmlFor="ticket-category">
                    Category
                    <AppSelect
                      id="ticket-category"
                      value={selectedCategory}
                      onValueChange={setSelectedCategory}
                      options={TICKET_CATEGORY_OPTIONS}
                      placeholder="Select a category"
                      disabled={submitting}
                      aria-label="Category"
                      triggerClassName="w-full"
                    />
                  </label>
                </div>
                {feedbackContext && <p className="text-sm">Class: {classes.find((item) => item.id === classId)?.name ?? classId}</p>}
                <div className="space-y-1.5 text-sm">
                  <p className="font-medium">Original question</p>
                  <p className="max-h-28 min-w-0 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-[#F7F7F7] p-3 text-[#444] [overflow-wrap:anywhere]">{question}</p>
                </div>
                <div className="space-y-1.5 text-sm font-medium">
                  <span>Agent answer</span>
                  {feedbackContext ? (
                    <div
                      id="ticket-agent-answer"
                      className="max-h-40 min-w-0 overflow-x-hidden overflow-y-auto rounded-md border border-[#DADADA] bg-[#F7F7F7] px-3 py-2 font-normal"
                    >
                      <MarkdownContent content={agentAnswer} allowImages={false} />
                    </div>
                  ) : (
                    <textarea
                      id="ticket-agent-answer"
                      aria-label="Agent answer"
                      value={agentAnswer}
                      readOnly
                      rows={3}
                      className="w-full rounded-md border border-[#DADADA] bg-[#F7F7F7] px-3 py-2 text-sm font-normal"
                    />
                  )}
                </div>
                {feedbackContext && feedbackContext.citations.length > 0 && (
                  <div className="flex min-w-0 max-w-full flex-wrap gap-2 [&>span]:min-w-0 [&>span]:max-w-full [&>span>button]:min-w-0 [&>span>button]:max-w-full [&_span.truncate]:max-w-full" aria-label="Ticket citations">
                    {feedbackContext.citations.map((citation) => (
                      <CitationChip key={citationKey(citation)} citation={citation} />
                    ))}
                  </div>
                )}
                <label className="block space-y-1.5 text-sm font-medium" htmlFor="ticket-question">
                  {feedbackContext ? 'Additional details (optional)' : 'Your question'}
                  <textarea
                    id="ticket-question"
                    ref={questionTextareaRef}
                    value={studentQuestion}
                    onChange={(event) => {
                      setStudentQuestion(event.target.value);
                      autoResizeTextarea(event.target);
                    }}
                    placeholder="What would you like your teacher to explain?"
                    required={!feedbackContext}
                    disabled={submitting}
                    maxLength={10000}
                    className="w-full resize-none overflow-hidden rounded-md border border-[#DADADA] bg-white px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    style={{ minHeight: '88px' }}
                  />
                </label>
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              </div>
              <DialogFooter data-testid="ticket-form-footer" className="shrink-0">
                <Button type="button" variant="outline" disabled={submitting} onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={submitting || loadingClasses || !selectedClassId || (!feedbackContext && !studentQuestion.trim())}>
                  {submitting ? 'Creating…' : feedbackContext ? 'Confirm and send' : 'Create ticket'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
