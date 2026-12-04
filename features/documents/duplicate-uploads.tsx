"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AUTH_TOKEN_KEY } from "@/components/ui/nav-config";
import { downloadDocumentFile, type DocumentItem, type UploadOutcome } from "@/lib/documents";

export function DuplicateUploads({ outcomes }: { outcomes: UploadOutcome[] }) {
  const [selected, setSelected] = React.useState<DocumentItem | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function download(item: DocumentItem) {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setError("Session expired. Please log in again.");
      return;
    }
    try {
      await downloadDocumentFile({ token }, item);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  }

  return (
    <>
      {outcomes.map(({ fileName, item }, index) => item && (
        <p key={`${item.id}-${index}`} className="mt-2 text-sm">
          {fileName} already exists.{" "}
          <button type="button" className="underline" onClick={() => { setError(null); setSelected(item); }}>
            Open existing
          </button>
        </p>
      ))}
      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        {selected && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{selected.fileName}</DialogTitle>
              <DialogDescription>
                Version {selected.version} · {selected.status} · {selected.className}
                {selected.syllabusUnitNumber && ` · Unit ${selected.syllabusUnitNumber}`}
              </DialogDescription>
            </DialogHeader>
            {selected.failureReason && <p>{selected.failureReason}</p>}
            {error && <p role="alert">{error}</p>}
            {selected.status !== "replaced" && (
              <button type="button" onClick={() => void download(selected)}>Download</button>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
