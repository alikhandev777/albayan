"use client";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";
import { ApiError, NetworkError } from "@albayan/api-client";
import { Alert, Badge, Button } from "@albayan/ui";

/** Human, actionable text for every error class the API can return (never "Error 409"). */
export function describeError(e: unknown): string {
  if (e instanceof NetworkError) return "Could not reach the server. Check your connection and try again.";
  if (e instanceof ApiError) {
    switch (e.code) {
      case "PRODUCT_VERSION_CONFLICT":
      case "VERSION_CONFLICT":
        return "This record was changed by another administrator. Reload it to review the latest version before saving.";
      case "UNIQUE_VIOLATION": return "A record with the same slug, code or email already exists.";
      case "IN_USE": return e.message;
      case "NOT_PUBLISHABLE": return e.message;
      case "PERMISSION_DENIED": return "You do not have permission to do that.";
      case "RATE_LIMITED": return "Too many requests. Please wait a moment.";
      case "VALIDATION_FAILED": return e.issues.length ? e.issues.map((i) => `${i.path || "form"}: ${i.message}`).join("; ") : e.message;
      default: return e.message || "Something went wrong.";
    }
  }
  return "Something went wrong.";
}

export const isConflict = (e: unknown) => e instanceof ApiError && (e.code === "VERSION_CONFLICT" || e.code === "PRODUCT_VERSION_CONFLICT");

export const notify = { ok: (m: string) => toast.success(m), fail: (e: unknown) => toast.error(describeError(e)) };

export function ConflictBanner({ onReload }: { onReload: () => void }) {
  return (
    <Alert tone="warning" title="Someone else saved this record first" role="alert">
      Your changes were NOT saved so nothing was overwritten.
      <div className="mt-2"><Button size="sm" variant="outline" onClick={onReload}>Reload latest version</Button></div>
    </Alert>
  );
}

/** Warns before leaving a page with unsaved edits (browser close/refresh). */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
}

export function StatusBadge({ status }: { status: string }) {
  const tone = ({ PUBLISHED: "success", VERIFIED: "success", ACTIVE: "success", CLOSED_WON: "success", DRAFT: "warning", PENDING: "warning", SUBMITTED: "teal", UNDER_REVIEW: "teal", NEEDS_INFORMATION: "warning", QUOTATION_PREPARED: "navy", CONTACTED: "navy", ARCHIVED: "neutral", DISABLED: "danger", REJECTED: "danger", CLOSED_LOST: "danger", CANCELLED: "neutral" } as const)[status as never] ?? "neutral";
  return <Badge tone={tone}>{status.replaceAll("_", " ").toLowerCase()}</Badge>;
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-navy">{title}</h1></div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

