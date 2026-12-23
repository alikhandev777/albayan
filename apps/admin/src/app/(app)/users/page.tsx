"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { systemAdminCreateUser, systemAdminListRoles, systemAdminListUsers, systemAdminUpdateRolePermissions, systemAdminUpdateUser } from "@albayan/api-client/fetch";
import { Alert, Button, Checkbox, Dialog, DialogContent, DialogTrigger, FormField, Input, Skeleton, Table, Td, Th } from "@albayan/ui";
import { formatDateTime } from "@albayan/i18n";
import { PageTitle, StatusBadge, describeError, notify } from "@/lib/ui-helpers";
import { useSession } from "@/lib/session";

type Role = Awaited<ReturnType<typeof systemAdminListRoles>>["items"][number];

export default function UsersPage() {
  const qc = useQueryClient();
  const me = useSession((s) => s.user);
  const users = useQuery({ queryKey: ["admin", "users"], queryFn: () => systemAdminListUsers({ page: 1, pageSize: 100 } as never) });
  const roles = useQuery({ queryKey: ["admin", "roles"], queryFn: () => systemAdminListRoles() });
  if (users.isPending || roles.isPending) return <Skeleton className="h-64" />;
  if (users.isError || roles.isError) return <Alert tone="danger" role="alert">{describeError(users.error ?? roles.error)}</Alert>;
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "users"] });

  return (
    <div className="space-y-10">
      <PageTitle title="Users & roles"><NewUser roles={roles.data.items} onDone={refresh} /></PageTitle>
      <Table aria-label="Admin users">
        <thead><tr><Th>Name</Th><Th>Email</Th><Th>Roles</Th><Th>Status</Th><Th>Last sign-in</Th><Th>Actions</Th></tr></thead>
        <tbody>
          {users.data.items.map((u) => (
            <tr key={u.id}>
              <Td className="font-semibold">{u.name}{u.id === me?.id ? " (you)" : ""}</Td><Td><span dir="ltr">{u.email}</span></Td><Td>{u.roles.join(", ")}</Td><Td><StatusBadge status={u.status} /></Td>
              <Td>{u.lastLoginAt ? formatDateTime(u.lastLoginAt, "en") : "—"}</Td>
              <Td className="space-x-2">
                {u.id !== me?.id ? (
                  <Button size="sm" variant="outline" onClick={async () => { try { await systemAdminUpdateUser(u.id, { version: u.version, status: u.status === "ACTIVE" ? "DISABLED" : "ACTIVE" }); notify.ok(u.status === "ACTIVE" ? "User disabled and signed out" : "User enabled"); void refresh(); } catch (e) { notify.fail(e); } }}>{u.status === "ACTIVE" ? "Disable" : "Enable"}</Button>
                ) : null}
                <RoleDialog user={u} roles={roles.data.items} onDone={refresh} />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>

      <section aria-labelledby="roles-h" className="space-y-4">
        <h2 id="roles-h" className="text-xl font-bold text-navy">Role permissions</h2>
        {roles.data.items.map((r) => <RoleEditor key={`${r.id}:${r.version}`} role={r} all={roles.data.allPermissions} />)}
      </section>
    </div>
  );
}

function NewUser({ roles, onDone }: { roles: Role[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: "", email: "", password: "", role: "sales" });
  const [err, setErr] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button>New user</Button></DialogTrigger>
      <DialogContent title="New admin user">
        <div className="space-y-4">
          {err ? <Alert tone="danger" role="alert">{err}</Alert> : null}
          <FormField id="nu-name" label="Name">{(a) => <Input {...a} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</FormField>
          <FormField id="nu-email" label="Email">{(a) => <Input {...a} type="email" dir="ltr" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />}</FormField>
          <FormField id="nu-pw" label="Temporary password">{(a) => <Input {...a} type="password" autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />}</FormField>
          <FormField id="nu-role" label="Role">{(a) => <select {...a} className="h-11 w-full rounded-md border border-navy/30 px-3" value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>{roles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</select>}</FormField>
          <Button onClick={async () => { setErr(null); try { await systemAdminCreateUser({ name: v.name, email: v.email, password: v.password, roleKeys: [v.role] }); notify.ok("User created"); setOpen(false); setV({ name: "", email: "", password: "", role: "sales" }); onDone(); } catch (e) { setErr(describeError(e)); } }}>Create user</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RoleDialog({ user, roles, onDone }: { user: { id: string; version: number; roles: string[]; name: string }; roles: Role[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<string[]>(user.roles);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="ghost">Roles</Button></DialogTrigger>
      <DialogContent title={`Roles for ${user.name}`}>
        <div className="space-y-2">{roles.map((r) => <label key={r.key} className="flex items-center gap-2"><Checkbox checked={sel.includes(r.key)} onChange={(e) => setSel(e.target.checked ? [...sel, r.key] : sel.filter((k) => k !== r.key))} />{r.name}</label>)}</div>
        <Button className="mt-4" disabled={sel.length === 0} onClick={async () => { try { await systemAdminUpdateUser(user.id, { version: user.version, roleKeys: sel }); notify.ok("Roles updated"); setOpen(false); onDone(); } catch (e) { notify.fail(e); } }}>Save roles</Button>
      </DialogContent>
    </Dialog>
  );
}

function RoleEditor({ role, all }: { role: Role; all: Array<{ key: string; description: string }> }) {
  const qc = useQueryClient();
  const [sel, setSel] = useState<string[]>(role.permissions);
  const locked = role.key === "super_admin";
  return (
    <details className="rounded-lg border border-line bg-white p-4">
      <summary className="cursor-pointer font-semibold text-navy">{role.name} <span className="font-normal text-muted">— {role.permissions.length} permissions</span></summary>
      <ul className="mt-3 grid gap-1 md:grid-cols-2">
        {all.map((p) => (
          <li key={p.key}><label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" disabled={locked} checked={locked || sel.includes(p.key)} onChange={(e) => setSel(e.target.checked ? [...sel, p.key] : sel.filter((k) => k !== p.key))} /><span><span className="font-mono text-xs">{p.key}</span><span className="block text-muted">{p.description}</span></span></label></li>
        ))}
      </ul>
      {!locked ? <Button className="mt-3" size="sm" onClick={async () => { try { await systemAdminUpdateRolePermissions(role.id, { permissions: sel, version: role.version }); notify.ok("Permissions saved"); await qc.invalidateQueries({ queryKey: ["admin", "roles"] }); } catch (e) { notify.fail(e); } }}>Save permissions</Button> : <p className="mt-3 text-sm text-muted">Always has every permission.</p>}
    </details>
  );
}
