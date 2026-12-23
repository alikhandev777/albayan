"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { systemAdminListSettings, systemAdminUpdateSetting } from "@albayan/api-client/fetch";
import { ApiError } from "@albayan/api-client";
import { Alert, Button, Skeleton, Textarea } from "@albayan/ui";
import { ConflictBanner, PageTitle, describeError, isConflict, notify } from "@/lib/ui-helpers";

export default function SettingsPage() {
  const q = useQuery({ queryKey: ["admin", "settings"], queryFn: () => systemAdminListSettings() });
  if (q.isPending) return <Skeleton className="h-64" />;
  if (q.isError) return <Alert tone="danger" role="alert">{describeError(q.error)}</Alert>;
  return (
    <div className="space-y-6">
      <PageTitle title="Settings" />
      {q.data.items.map((s) => <SettingEditor key={`${s.key}:${s.version ?? 0}`} s={s} />)}
    </div>
  );
}

function SettingEditor({ s }: { s: Awaited<ReturnType<typeof systemAdminListSettings>>["items"][number] }) {
  const qc = useQueryClient();
  const initial = JSON.stringify(s.value, null, 2);
  const [text, setText] = useState(initial);
  const [errs, setErrs] = useState<string[]>([]);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save() {
    setErrs([]); setConflict(false);
    let value: unknown;
    try { value = JSON.parse(text); } catch { return setErrs(["Not valid JSON."]); }
    setBusy(true);
    try {
      await systemAdminUpdateSetting(s.key, { value, ...(s.version ? { version: s.version } : {}) } as never);
      notify.ok(`${s.key} saved`);
      await qc.invalidateQueries({ queryKey: ["admin", "settings"] });
    } catch (e) {
      if (isConflict(e)) setConflict(true);
      else if (e instanceof ApiError && e.issues.length) setErrs(e.issues.map((i) => `${i.path || "value"}: ${i.message}`));
      else setErrs([describeError(e)]);
    } finally { setBusy(false); }
  }
  return (
    <section aria-labelledby={`s-${s.key}`} className="space-y-3 rounded-lg border border-line bg-white p-5">
      <h2 id={`s-${s.key}`} className="font-mono text-lg font-bold text-navy">{s.key}</h2>
      {conflict ? <ConflictBanner onReload={() => void qc.invalidateQueries({ queryKey: ["admin", "settings"] })} /> : null}
      {errs.length ? <Alert tone="danger" role="alert"><ul className="list-disc ps-5">{errs.map((e) => <li key={e}>{e}</li>)}</ul></Alert> : null}
      <Textarea aria-label={`${s.key} (JSON)`} dir="ltr" rows={Math.min(18, text.split("\n").length + 1)} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-sm" />
      <Button loading={busy} disabled={text === initial} onClick={() => void save()}>Save</Button>
    </section>
  );
}
