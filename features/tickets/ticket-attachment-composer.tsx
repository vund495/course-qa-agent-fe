"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Paperclip, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { deleteTicketAttachment } from "./api";
import {
  TicketAttachmentControls,
  type PendingTicketAttachment,
} from "./ticket-attachment-controls";

export type { PendingTicketAttachment } from "./ticket-attachment-controls";

/**
 * Standalone attachment row: paperclip + emoji controls, the pending
 * thumbnails and any upload error. The reply panel reuses the same pieces
 * separately so its controls can live inside the formatting toolbar.
 */
export function TicketAttachmentComposer({
  ticketId,
  value,
  onChange,
  disabled = false,
  compact = false,
  onUploadingChange,
}: {
  ticketId: string;
  value: PendingTicketAttachment[];
  onChange: (next: PendingTicketAttachment[]) => void;
  disabled?: boolean;
  compact?: boolean;
  /** Lets the parent disable its submit button while an image is uploading. */
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const [localError, setLocalError] = React.useState<string | null>(null);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <TicketAttachmentControls
          ticketId={ticketId}
          value={value}
          onChange={onChange}
          disabled={disabled}
          compact={compact}
          onUploadingChange={onUploadingChange}
          onError={setLocalError}
        />
      </div>

      <TicketAttachmentThumbnails value={value} onChange={onChange} disabled={disabled} />

      {localError && (
        <p role="alert" className="text-xs text-red-700">
          {localError}
        </p>
      )}
    </div>
  );
}

/** Preview strip for pending attachments (images and picked emoji). */
export function TicketAttachmentThumbnails({
  value,
  onChange,
  disabled = false,
}: {
  value: PendingTicketAttachment[];
  onChange: (next: PendingTicketAttachment[]) => void;
  disabled?: boolean;
}) {
  const reduceMotion = useReducedMotion();

  function remove(item: PendingTicketAttachment) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    onChange(value.filter((entry) => entry.id !== item.id));
    // Best effort: the row is harmless if the request fails, the backend
    // drops unsent attachments after 24 hours.
    void deleteTicketAttachment(item.id).catch(() => undefined);
  }

  return (
    <AnimatePresence initial={false}>
      {value.length > 0 && (
        <motion.ul
          key="attachments"
          initial={reduceMotion ? false : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="flex flex-wrap items-center gap-2 overflow-hidden"
        >
          {value.map((item) => (
            <motion.li
              key={item.id}
              layout={!reduceMotion}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className={cn(
                "group relative flex size-14 items-center justify-center rounded-md border border-[#E5E5E5] bg-[#F7F7F7]",
                item.kind === "IMAGE" && "overflow-hidden",
              )}
            >
              {item.kind === "IMAGE" ? (
                item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- authenticated blob preview
                  <img
                    src={item.previewUrl}
                    alt={item.file_name ?? "Attached image"}
                    className="size-full object-cover"
                  />
                ) : (
                  <Paperclip className="size-4 text-[#8A8A8A]" aria-hidden="true" />
                )
              ) : (
                <span className="text-2xl leading-none">{item.emoji}</span>
              )}
              <button
                type="button"
                onClick={() => remove(item)}
                disabled={disabled}
                className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border border-[#DADADA] bg-white text-[#5A5A5A] opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none"
                aria-label="Remove attachment"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </AnimatePresence>
  );
}
