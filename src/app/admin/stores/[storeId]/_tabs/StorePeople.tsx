"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Plus, Wand2 } from "lucide-react";
import { useToast } from "@/components/ToastContext";
import { api, errorMessage, type AddUserResult, type AppUser, type Invitation, type Role } from "../../../_lib/api";
import { formatDateTime, generatePassword, relativeTime } from "../../../_lib/format";
import { peopleAt, type Person } from "../../../_lib/people";
import {
  Button,
  Chip,
  ConfirmDialog,
  CopyButton,
  Dialog,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  Notice,
  SecretBox,
  Select,
  Spinner,
  table,
  useLoad,
  type FieldControlProps
} from "../../../_components/ui";
import { RowMenu } from "../../../_components/Menu";
import type { StoreTabProps } from "./shared";

/**
 * The people who can sign in at this store, and their role here (D-22: access is to a store).
 * Logins belong to the store's account record, so the list reads that and keeps only people with
 * an active assignment to this store. Removing someone here leaves their other stores alone.
 */

const EMAIL_LIKE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

function signInLabel(u: AppUser): { label: string; tone: "amber" | "blue" | "green" } {
  if (u.status === "pending_enrollment") return { label: "Invited", tone: "amber" };
  if (u.loginType === "managed" || u.passwordSetBy === "admin") return { label: "Password set by admin", tone: "blue" };
  return { label: "Own password", tone: "green" };
}

function enrollUrl(): string {
  return typeof window === "undefined" ? "/enroll" : `${window.location.origin}/enroll`;
}

function defaultRole(roles: Role[]): string {
  return (roles.find((r) => r.roleId !== "org_admin") ?? roles[0])?.roleId ?? "";
}

function PersonStatus({ user }: { user: AppUser }) {
  if (user.status === "disabled") return <Chip tone="gray" dot>Turned off</Chip>;
  if (user.status === "pending_enrollment") return <Chip tone="amber" dot>Invited</Chip>;
  return <Chip tone="green" dot>Active</Chip>;
}

type Action =
  | { kind: "role"; person: Person }
  | { kind: "password"; user: AppUser }
  | { kind: "invite"; user: AppUser; invitation: Invitation }
  | { kind: "disable"; user: AppUser }
  | { kind: "remove"; person: Person };

export function StorePeople({ storeId, store, refreshStore }: StoreTabProps) {
  const { toast } = useToast();
  const orgId = store.organizationId;
  const { data, error, loading, reload } = useLoad(async () => {
    const [users, roles] = await Promise.all([api.listUsers(orgId), api.listRoles(storeId)]);
    return { users: users.users, roles: roles.roles };
  }, [orgId, storeId]);
  const [adding, setAdding] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [resending, setResending] = useState<string | null>(null);

  const people = useMemo(() => (data ? peopleAt(data.users, storeId) : []), [data, storeId]);
  const roleName = useMemo(() => {
    const map = new Map((data?.roles ?? []).map((r) => [r.roleId, r.roleName]));
    return (id: string) => map.get(id) ?? id;
  }, [data]);

  const refresh = () => {
    void reload();
    refreshStore();
  };

  async function resendInvite(user: AppUser) {
    setResending(user.appUserId);
    try {
      const invitation = await api.resendInvite(orgId, user.appUserId);
      setAction({ kind: "invite", user, invitation });
      toast(invitation.emailed ? `Invitation sent again to ${user.email}` : "New invitation code made", "success");
    } catch (e) {
      toast(errorMessage(e, "Couldn't send the invitation again."), "error");
    } finally {
      setResending(null);
    }
  }

  async function enable(user: AppUser) {
    try {
      await api.updateUser(orgId, user.appUserId, { status: "active" });
      toast(`${user.name || user.email} turned on`, "success");
      refresh();
    } catch (e) {
      toast(errorMessage(e, "Couldn't turn the login on."), "error");
    }
  }

  function menuItems(person: Person) {
    const u = person.user;
    const blocked = Boolean(u.loginChangeBlocked);
    return [
      { label: "Change role", onSelect: () => setAction({ kind: "role", person }), hidden: (data?.roles.length ?? 0) < 2 },
      // A login another account shares: these change it everywhere, so the server refuses them
      // (LOGIN_SHARED) and the row says why instead.
      { label: "Set a new password", onSelect: () => setAction({ kind: "password", user: u }), hidden: u.loginType !== "managed" || blocked },
      { label: "Invite again", onSelect: () => void resendInvite(u), hidden: u.status !== "pending_enrollment" || blocked },
      { label: "Turn on", onSelect: () => void enable(u), hidden: u.status !== "disabled" || blocked },
      { label: "Turn off", onSelect: () => setAction({ kind: "disable", user: u }), hidden: u.status === "disabled" || blocked, danger: true },
      { label: "Remove from this store", onSelect: () => setAction({ kind: "remove", person }), danger: true }
    ];
  }

  return (
    <section aria-labelledby="store-people" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="store-people" className="text-[15px] font-bold">
            People
          </h2>
          <p className="max-w-2xl text-sm text-slate-600">
            Who signs in to StoreDesk Desktop and StoreDesk Mobile at {store.name}, and their role here.
          </p>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" />}
          onClick={() => setAdding(true)}
          disabled={!data || data.roles.length === 0}
        >
          Add a person
        </Button>
      </div>

      {error ? (
        <ErrorBanner error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Spinner label="Loading people" />
      ) : !data ? null : (
        <>
          {data.roles.length === 0 ? <Notice tone="amber">Make a role below before adding people.</Notice> : null}
          {people.length === 0 ? (
            <EmptyState title="Nobody can sign in here yet">
              Add the owner or manager first, with a password you set or an e-mail invitation.
            </EmptyState>
          ) : (
            <>
              {/* Phones and tablets: one card per person. */}
              <ul className="space-y-2 lg:hidden" aria-label="People at this store">
                {people.map((person) => {
                  const u = person.user;
                  const how = signInLabel(u);
                  return (
                    <li key={u.appUserId} className="rounded-lg border border-slate-200 bg-white p-3 shadow-[var(--shadow-card)]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="break-all font-semibold">{u.email}</div>
                          <div className="text-[13px] text-slate-600">
                            {u.name ? `${u.name} · ` : ""}
                            {roleName(person.assignment.role)}
                          </div>
                        </div>
                        {resending === u.appUserId ? <Spinner label="Sending" /> : <RowMenu label={`Actions for ${u.email}`} items={menuItems(person)} />}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <PersonStatus user={u} />
                        <Chip tone={how.tone}>{how.label}</Chip>
                      </div>
                      {u.loginChangeBlocked ? <p className="mt-1.5 text-[12px] text-slate-500">{u.loginChangeBlocked}</p> : null}
                      {u.lastLoginAt ? (
                        <p className="mt-1 text-[12px] text-slate-500" title={formatDateTime(u.lastLoginAt)}>
                          Signed in {relativeTime(u.lastLoginAt)}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              <div className={`${table.wrap} hidden lg:block`}>
                <table className={table.table}>
                  <caption className="sr-only">People at this store</caption>
                  <thead className={table.thead}>
                    <tr>
                      <th scope="col" className={table.th}>Login</th>
                      <th scope="col" className={table.th}>Name</th>
                      <th scope="col" className={table.th}>Role here</th>
                      <th scope="col" className={table.th}>How they sign in</th>
                      <th scope="col" className={table.th}>Status</th>
                      <th scope="col" className={table.th}><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {people.map((person) => {
                      const u = person.user;
                      const how = signInLabel(u);
                      return (
                        <tr key={u.appUserId} className={table.tr}>
                          <td className={`${table.td} break-all font-medium`}>{u.email}</td>
                          <td className={table.td}>{u.name || <span className="text-slate-400">—</span>}</td>
                          <td className={table.td}>{roleName(person.assignment.role)}</td>
                          <td className={table.td}>
                            <Chip tone={how.tone}>{how.label}</Chip>
                            {u.loginChangeBlocked ? <div className="mt-1 max-w-xs text-[11.5px] text-slate-500">{u.loginChangeBlocked}</div> : null}
                          </td>
                          <td className={`${table.td} whitespace-nowrap`}>
                            <PersonStatus user={u} />
                            {u.lastLoginAt ? (
                              <div className="mt-0.5 text-[11.5px] text-slate-500" title={formatDateTime(u.lastLoginAt)}>
                                signed in {relativeTime(u.lastLoginAt)}
                              </div>
                            ) : null}
                          </td>
                          <td className={`${table.td} text-right`}>
                            {resending === u.appUserId ? <Spinner label="Sending" /> : null}
                            <RowMenu label={`Actions for ${u.email}`} items={menuItems(person)} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <AddPersonDialog
            open={adding}
            orgId={orgId}
            storeId={storeId}
            storeName={store.name}
            roles={data.roles}
            users={data.users}
            onClose={() => setAdding(false)}
            onAdded={refresh}
          />

          {action?.kind === "role" ? (
            <RoleDialog orgId={orgId} person={action.person} roles={data.roles} onClose={() => setAction(null)} onChanged={refresh} />
          ) : null}

          {action?.kind === "password" ? <PasswordDialog orgId={orgId} user={action.user} onClose={() => setAction(null)} /> : null}

          {action?.kind === "invite" ? (
            <Dialog
              open
              onClose={() => setAction(null)}
              title={`Invitation for ${action.user.email}`}
              footer={<Button variant="primary" onClick={() => setAction(null)}>Done</Button>}
            >
              <InvitationDetails invitation={action.invitation} email={action.user.email} />
            </Dialog>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={action?.kind === "disable"}
        onClose={() => setAction(null)}
        title={`Turn off ${action?.kind === "disable" ? action.user.name || action.user.email : ""}?`}
        confirmLabel="Turn off"
        destructive
        onConfirm={async () => {
          if (action?.kind !== "disable") return;
          await api.updateUser(orgId, action.user.appUserId, { status: "disabled" });
          toast(`${action.user.name || action.user.email} turned off`, "success");
          refresh();
        }}
      >
        <p>
          They can&apos;t sign in with this login at any store until you turn it on again. Stores sign them out at
          their next sync.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={action?.kind === "remove"}
        onClose={() => setAction(null)}
        title={`Remove ${action?.kind === "remove" ? action.person.user.email : ""} from ${store.name}?`}
        confirmLabel="Remove from this store"
        destructive
        onConfirm={async () => {
          if (action?.kind !== "remove") return;
          await api.revokeAssignment(orgId, action.person.user.appUserId, action.person.assignment.assignmentId);
          toast(`${action.person.user.email} removed from ${store.name}`, "success");
          refresh();
        }}
      >
        <p>
          They lose their role here. Their login and any other stores stay as they are. This store signs them out at
          its next sync.
        </p>
      </ConfirmDialog>
    </section>
  );
}

// ── Add a person ─────────────────────────────────────────────────────────────

function PasswordInput({
  value,
  onChange,
  field,
  onGenerate
}: {
  value: string;
  onChange: (v: string) => void;
  field: FieldControlProps;
  onGenerate: () => void;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Input
          {...field}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          spellCheck={false}
          className="pr-9 font-mono"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <Button
        icon={<Wand2 className="h-3.5 w-3.5" />}
        onClick={() => {
          onGenerate();
          setShow(true);
        }}
      >
        Generate
      </Button>
    </div>
  );
}

function AddPersonDialog({
  open,
  orgId,
  storeId,
  storeName,
  roles,
  users,
  onClose,
  onAdded
}: {
  open: boolean;
  orgId: string;
  storeId: string;
  storeName: string;
  roles: Role[];
  users: AppUser[];
  onClose: () => void;
  onAdded: () => void;
}) {
  const { toast } = useToast();
  const [mode, setMode] = useState<"managed" | "invite">("managed");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState<{ res: AddUserResult; password: string | null } | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode("managed");
    setEmail("");
    setName("");
    setPassword("");
    setRole(defaultRole(roles));
    setError(null);
    setTouched(false);
    setResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const login = email.trim().toLowerCase();
  const known = users.find((u) => u.email.toLowerCase() === login);
  const alreadyHere = Boolean(known?.assignments.some((a) => a.status === "active" && a.storeId === storeId));
  const emailError = !login
    ? "Required."
    : !EMAIL_LIKE.test(login)
      ? "Use an e-mail-style name, like rakesh@storedesk.com."
      : alreadyHere
        ? "They can already sign in here. Change their role instead."
        : null;
  const passwordError = mode === "managed" && !known && password.length < MIN_PASSWORD ? `At least ${MIN_PASSWORD} characters.` : null;
  const canSubmit = !emailError && !passwordError && Boolean(role) && !busy;

  async function submit() {
    setTouched(true);
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      let res: AddUserResult;
      if (known) {
        // "Add a person" never changes an existing login: only the access here is added.
        await api.addAssignment(orgId, known.appUserId, { storeId, role });
        res = { user: known, existing: true };
      } else {
        res = await api.addUser(orgId, {
          mode,
          email: login,
          name: name.trim() || undefined,
          password: mode === "managed" ? password : undefined,
          assignments: [{ storeId, role }]
        });
      }
      onAdded();
      toast(res.existing ? `${login} can now sign in here` : `${login} added`, "success");
      setResult({ res, password: mode === "managed" && !res.existing ? password : null });
    } catch (e) {
      setError(errorMessage(e, "Couldn't add the person."));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const { res } = result;
    return (
      <Dialog open={open} onClose={onClose} title={res.existing ? "Access added" : "Person added"} footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
        <div className="space-y-3 text-sm">
          {res.existing ? (
            <Notice tone="amber">This login already exists. Only access to {storeName} was added; their password didn&apos;t change.</Notice>
          ) : null}
          {result.password ? (
            <>
              <p>Give these to {res.user.name || "them"} directly. Only a StoreDesk admin can change this password.</p>
              <div className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2">
                <span>
                  Login <code className="break-all font-mono">{res.user.email}</code>
                </span>
                <CopyButton value={res.user.email} />
              </div>
              <SecretBox label="Password" value={result.password} />
            </>
          ) : null}
          {res.invitationCode ? (
            <InvitationDetails
              invitation={{ invitationCode: res.invitationCode, expiresAt: res.invitationExpiresAt, emailed: res.emailed }}
              email={res.user.email}
            />
          ) : null}
          <p className="text-slate-600">The store picks up the change at its next sync, usually within a minute.</p>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissable={!busy}
      size="lg"
      title={`Add a person to ${storeName}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="add-person-form" busy={busy} disabled={touched && !canSubmit}>
            {known ? "Add access" : mode === "invite" ? "Add and invite" : "Add person"}
          </Button>
        </>
      }
    >
      <form
        id="add-person-form"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {known ? null : (
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-semibold text-slate-700">How will they sign in?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  { key: "managed", title: "Set a login and password now", body: "You choose both. Only a StoreDesk admin can change the password." },
                  { key: "invite", title: "Invite by e-mail", body: "They get an invitation code and choose their own password." }
                ] as const
              ).map((opt) => (
                <label
                  key={opt.key}
                  className={`flex cursor-pointer gap-2.5 rounded-md border p-3 text-sm ${mode === opt.key ? "border-[var(--emerald,#047857)] bg-emerald-50" : "border-slate-200 hover:bg-slate-50"}`}
                >
                  <input
                    type="radio"
                    name="person-signin-mode"
                    value={opt.key}
                    className="mt-0.5 h-4 w-4 accent-[var(--emerald,#047857)]"
                    checked={mode === opt.key}
                    onChange={() => setMode(opt.key)}
                  />
                  <span>
                    <span className="block font-semibold">{opt.title}</span>
                    <span className="block text-xs text-slate-500">{opt.body}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={mode === "invite" && !known ? "E-mail" : "Login"}
            hint={mode === "invite" ? "The invitation goes here." : "Any e-mail-style name; it doesn't have to be a real mailbox."}
            error={email || touched ? emailError : null}
          >
            {(p) => (
              <Input
                {...p}
                autoFocus
                type="email"
                autoComplete="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rakesh@storedesk.com"
              />
            )}
          </Field>
          {known ? null : (
            <Field label="Name" optional>
              {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} placeholder="Rakesh" />}
            </Field>
          )}
        </div>

        {known && !alreadyHere ? (
          <Notice tone="amber">This login already exists. Only access to {storeName} will be added; their password won&apos;t change.</Notice>
        ) : !known && mode === "managed" ? (
          <Field label="Password" hint="Only an admin can change it. You'll see it once more after adding, to copy." error={touched ? passwordError : null}>
            {(p) => <PasswordInput field={p} value={password} onChange={setPassword} onGenerate={() => setPassword(generatePassword())} />}
          </Field>
        ) : null}

        <Field label="Role here">
          {(p) => (
            <Select {...p} value={role} onChange={(e) => setRole(e.target.value)}>
              {roles.map((r) => (
                <option key={r.roleId} value={r.roleId}>
                  {r.roleName}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {error ? <Notice tone="red">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}

function InvitationDetails({ invitation, email }: { invitation: Invitation; email: string }) {
  const link = enrollUrl();
  return (
    <div className="space-y-3 text-sm">
      {invitation.emailed ? (
        <Notice tone="green">We e-mailed the invitation to {email}.</Notice>
      ) : (
        <Notice tone="blue">E-mail isn&apos;t set up here, so send the code to {email} yourself.</Notice>
      )}
      <SecretBox
        label="Invitation code"
        value={invitation.invitationCode}
        note={
          <>
            Shown once{invitation.expiresAt ? `; expires ${formatDateTime(invitation.expiresAt)}` : ""}. Send it to them
            directly: anyone holding it can claim the login.
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2">
        <span>
          They open <code className="break-all font-mono">{link}</code>, paste the code and choose a password.
        </span>
        <CopyButton value={link} label="Copy link" />
      </div>
    </div>
  );
}

// ── Row actions ──────────────────────────────────────────────────────────────

function RoleDialog({
  orgId,
  person,
  roles,
  onClose,
  onChanged
}: {
  orgId: string;
  person: Person;
  roles: Role[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [role, setRole] = useState(person.assignment.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (role === person.assignment.role) return onClose();
    setBusy(true);
    setError(null);
    try {
      await api.updateAssignment(orgId, person.user.appUserId, person.assignment.assignmentId, { role });
      toast("Role changed", "success");
      onChanged();
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Couldn't change the role."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissable={!busy}
      size="sm"
      title={`Role for ${person.user.email}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" type="submit" form="role-form" busy={busy}>Save</Button>
        </>
      }
    >
      <form id="role-form" className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label="Role here">
          {(p) => (
            <Select {...p} value={role} onChange={(e) => setRole(e.target.value)}>
              {roles.map((r) => (
                <option key={r.roleId} value={r.roleId}>{r.roleName}</option>
              ))}
            </Select>
          )}
        </Field>
        {error ? <Notice tone="red">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}

function PasswordDialog({ orgId, user, onClose }: { orgId: string; user: AppUser; onClose: () => void }) {
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const valid = password.length >= MIN_PASSWORD;

  async function submit() {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await api.setUserPassword(orgId, user.appUserId, password);
      toast(`Password changed for ${user.email}`, "success");
      setDone(password);
    } catch (e) {
      setError(errorMessage(e, "Couldn't change the password."));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Dialog open onClose={onClose} title="Password changed" footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
        <div className="space-y-3 text-sm">
          <p>Give the new password to {user.name || user.email}. Stores sign them out at their next sync.</p>
          <SecretBox label="New password" value={done} />
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissable={!busy}
      size="sm"
      title={`Set a new password for ${user.email}`}
      description="The old password stops working and they are signed out at every store."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" type="submit" form="password-form" busy={busy} disabled={!valid}>Set password</Button>
        </>
      }
    >
      <form id="password-form" className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label="New password" hint={`At least ${MIN_PASSWORD} characters.`}>
          {(p) => <PasswordInput field={p} value={password} onChange={setPassword} onGenerate={() => setPassword(generatePassword())} />}
        </Field>
        {error ? <Notice tone="red">{error}</Notice> : null}
      </form>
    </Dialog>
  );
}
