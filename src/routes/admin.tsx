import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDate, fmtDateTime, pageHead } from "@/lib/format";
import type { Invitation, Member, Post } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { Avatar, MemberName, PageHeader } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/admin")({
  head: () => pageHead("Administration", "Manage MASRI HEAT members, content, events and polls."),
  component: Admin,
});

function Admin() {
  const { t, isAdmin, role, state, refresh, getMember, me } = useStore();
  const [adminMembers, setAdminMembers] = useState<(Member & { status?: string })[]>([]);
  const [badgeCatalog, setBadgeCatalog] = useState<string[]>([]);
  const [moderationPosts, setModerationPosts] = useState<Post[]>([]);
  const [ev, setEv] = useState({ title: "", date: "", description: "" });
  const [poll, setPoll] = useState({ question: "", options: "" });
  const [official, setOfficial] = useState({ title: "", body: "" });
  const loadAdmin = useCallback(async () => {
    const [memberList, queue, badges] = await Promise.all([
      api.getPage<Member & { status?: string }>("/admin/members?per_page=100"),
      api.getPage<Post>("/admin/moderation/posts?per_page=100"),
      api.get<string[]>("/admin/badges"),
    ]);
    setAdminMembers(memberList.data);
    setModerationPosts(queue.data);
    setBadgeCatalog(badges);
  }, []);
  useEffect(() => {
    if (isAdmin) void loadAdmin();
  }, [isAdmin, loadAdmin]);
  const done = () => {
    void Promise.all([refresh(), loadAdmin()]);
    toast.success(t("admin.saved"));
  };

  if (!isAdmin)
    return (
      <div className="py-20 text-center">
        <ShieldAlert className="mx-auto size-10 text-destructive" />
        <p className="mt-3 text-muted-foreground">{t("admin.denied")}</p>
      </div>
    );

  return (
    <div>
      <PageHeader title={t("admin.title")} subtitle={t("admin.subtitle")} />
      <Tabs defaultValue={role === "ellene" ? "official" : "members"}>
        <TabsList className="mb-4 flex h-auto flex-wrap">
          <TabsTrigger value="members">{t("admin.members")}</TabsTrigger>
          <TabsTrigger value="moderation">{t("admin.moderation")}</TabsTrigger>
          <TabsTrigger value="events">{t("admin.events")}</TabsTrigger>
          <TabsTrigger value="polls">{t("admin.polls")}</TabsTrigger>
          <TabsTrigger value="invitations">{t("admin.invitations")}</TabsTrigger>
          <TabsTrigger value="audit">{t("admin.audit")}</TabsTrigger>
          <TabsTrigger value="stats">{t("admin.stats")}</TabsTrigger>
          {role === "ellene" && (
            <TabsTrigger value="official">{t("admin.ellenePanel")}</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="members">
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {adminMembers.map((m) => {
              const inactive = m.status !== "active";
              const staffProtected = role === "ellene" && m.role === "admin";
              return (
                <li
                  key={m.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:flex"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar member={m} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        <MemberName member={m} />{" "}
                        {inactive && (
                          <span className="text-xs text-destructive">
                            · {t(`admin.status.${m.status}` as TranslationKey)}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{t(`role.${m.role}`)}</div>
                    </div>
                  </div>
                  {m.role !== "ellene" && m.id !== me?.id && !staffProtected && (
                    <div className="flex gap-1">
                      <MemberAccessEditor
                        key={`${m.id}-${m.role}-${m.badges.join(",")}`}
                        member={m}
                        badgeCatalog={badgeCatalog}
                        canManageRole={role === "admin"}
                        t={t}
                        onSave={(changes) => {
                          void api
                            .patch(`/admin/members/${m.id}`, changes)
                            .then(done)
                            .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                        }}
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          void api
                            .patch(`/admin/members/${m.id}`, {
                              status: inactive ? "active" : "suspended",
                            })
                            .then(done)
                            .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                        }}
                      >
                        {inactive ? t("admin.activate") : t("admin.suspend")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => {
                          void api
                            .patch(`/admin/members/${m.id}`, { status: "removed" })
                            .then(done)
                            .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                        }}
                      >
                        {t("admin.remove")}
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </TabsContent>

        <TabsContent value="moderation">
          <h3 className="mb-3 font-semibold">{t("admin.queue")}</h3>
          <ul className="space-y-2">
            {moderationPosts.slice(0, 6).map((p) => (
              <li
                key={p.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3 sm:flex"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-muted-foreground">
                    <MemberName member={getMember(p.authorId) ?? { displayName: "—" }} /> ·{" "}
                    {fmtDate(p.createdAt, state.lang)}
                  </div>
                  <p className="line-clamp-2 text-sm">{p.text}</p>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void api
                        .post(`/admin/posts/${p.id}/moderate`, { action: "approve" })
                        .then(done);
                    }}
                  >
                    {t("admin.approve")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => {
                      void api
                        .post(`/admin/posts/${p.id}/moderate`, { action: "remove" })
                        .then(done);
                    }}
                  >
                    {t("admin.remove")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="events">
          <form
            className="mb-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!ev.title || !ev.date) return;
              void api
                .post("/events", {
                  title: ev.title,
                  description: ev.description || ev.title,
                  startsAt: new Date(ev.date).toISOString(),
                  durationMin: 60,
                  kind: "community",
                  mediaId: null,
                  premiumOnly: false,
                  status: "scheduled",
                })
                .then(() => {
                  setEv({ title: "", date: "", description: "" });
                  done();
                })
                .catch((error: unknown) => toast.error(apiErrorText(t, error)));
            }}
          >
            <div>
              <Label htmlFor="evt">Title</Label>
              <Input
                id="evt"
                value={ev.title}
                onChange={(e) => setEv({ ...ev, title: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="evd">Date</Label>
              <Input
                id="evd"
                type="datetime-local"
                value={ev.date}
                onChange={(e) => setEv({ ...ev, date: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="evdesc">Description</Label>
              <Textarea
                id="evdesc"
                value={ev.description}
                onChange={(e) => setEv({ ...ev, description: e.target.value })}
              />
            </div>
            <Button type="submit" className="bg-gold sm:w-fit">
              {t("admin.newEvent")}
            </Button>
          </form>
          <ul className="space-y-2">
            {state.events.map((e) => (
              <li
                key={e.id}
                className="flex justify-between gap-3 rounded-lg border border-border px-4 py-2 text-sm"
              >
                <span className="truncate">{e.title}</span>
                <span className="shrink-0 text-muted-foreground">
                  {fmtDateTime(e.date, state.lang)}
                </span>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="polls">
          <form
            className="mb-6 space-y-3 rounded-xl border border-border bg-card p-4"
            onSubmit={(e) => {
              e.preventDefault();
              const opts = poll.options
                .split("\n")
                .map((o) => o.trim())
                .filter(Boolean);
              if (!poll.question || opts.length < 2) return;
              void api
                .post("/polls", {
                  question: poll.question,
                  closesAt: new Date(Date.now() + 7 * 864e5).toISOString(),
                  options: opts.map((label) => ({ label })),
                  closed: false,
                })
                .then(() => {
                  setPoll({ question: "", options: "" });
                  done();
                })
                .catch((error: unknown) => toast.error(apiErrorText(t, error)));
            }}
          >
            <div>
              <Label htmlFor="pq">Question</Label>
              <Input
                id="pq"
                value={poll.question}
                onChange={(e) => setPoll({ ...poll, question: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="po">Options (1 / line)</Label>
              <Textarea
                id="po"
                value={poll.options}
                onChange={(e) => setPoll({ ...poll, options: e.target.value })}
              />
            </div>
            <Button type="submit" className="bg-gold">
              {t("admin.newPoll")}
            </Button>
          </form>
          <ul className="space-y-2">
            {state.polls.map((p) => (
              <li key={p.id} className="rounded-lg border border-border px-4 py-2 text-sm">
                {p.question}
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="invitations">
          <InvitationsPanel t={t} lang={state.lang} />
        </TabsContent>

        <TabsContent value="audit">
          <AuditPanel t={t} lang={state.lang} />
        </TabsContent>

        <TabsContent value="stats">
          <AdminStatsPanel t={t} lang={state.lang} />
        </TabsContent>

        {role === "ellene" && (
          <TabsContent value="official">
            <form
              className="space-y-3 rounded-xl border border-primary/40 bg-card p-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!official.title || !official.body) return;
                void api
                  .post("/announcements", {
                    kind: "announcement",
                    title: official.title,
                    body: official.body,
                    mediaId: null,
                    publishedOn: new Date().toISOString().slice(0, 10),
                    status: "published",
                  })
                  .then(() => {
                    setOfficial({ title: "", body: "" });
                    done();
                  })
                  .catch((error: unknown) => toast.error(apiErrorText(t, error)));
              }}
            >
              <div>
                <Label htmlFor="ot">Title</Label>
                <Input
                  id="ot"
                  value={official.title}
                  onChange={(e) => setOfficial({ ...official, title: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="ob">Message</Label>
                <Textarea
                  id="ob"
                  value={official.body}
                  onChange={(e) => setOfficial({ ...official, body: e.target.value })}
                />
              </div>
              <Button type="submit" className="bg-gold">
                {t("admin.publishOfficial")}
              </Button>
            </form>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function InvitationsPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: "en" | "fr" }) {
  const perPage = 10;
  const [page, setPage] = useState(1);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const result = await api.getPage<Invitation>(
        `/admin/invitations?page=${page}&per_page=${perPage}`,
      );
      setInvitations(result.data);
      setTotalPages(Number(result.meta?.["totalPages"] ?? 1));
    } catch (error) {
      setLoadFailed(true);
      toast.error(apiErrorText(t, error));
    } finally {
      setLoading(false);
    }
  }, [page, t]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  const createInvitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreating(true);
    try {
      const created = await api.post<Invitation>("/admin/invitations", {
        code: code.trim() || undefined,
        maxUses: maxUses ? Number(maxUses) : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      setCode("");
      setMaxUses("");
      setExpiresAt("");
      if (page !== 1) setPage(1);
      else await loadInvitations();
      toast.success(`${t("admin.invitationCreated")} ${created.code}`);
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setCreating(false);
    }
  };

  const revokeInvitation = async (invitation: Invitation) => {
    if (!window.confirm(t("admin.confirmRevokeInvitation"))) return;
    setRevokingId(invitation.id);
    try {
      await api.delete(`/admin/invitations/${invitation.id}`);
      if (page > 1 && invitations.length === 1) setPage((current) => current - 1);
      else await loadInvitations();
      toast.success(t("admin.invitationRevoked"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <form
        className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
        onSubmit={(event) => void createInvitation(event)}
      >
        <div>
          <Label htmlFor="invitation-code">{t("admin.invitationCode")}</Label>
          <Input
            id="invitation-code"
            value={code}
            maxLength={17}
            pattern="[A-Za-z0-9]{4,8}(-[A-Za-z0-9]{4,8})?"
            placeholder={t("admin.invitationCodePlaceholder")}
            onChange={(event) => setCode(event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="invitation-max-uses">{t("admin.invitationMaxUses")}</Label>
          <Input
            id="invitation-max-uses"
            type="number"
            min={1}
            max={65535}
            step={1}
            value={maxUses}
            placeholder={t("admin.invitationUnlimited")}
            onChange={(event) => setMaxUses(event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="invitation-expires-at">{t("admin.invitationExpiresAt")}</Label>
          <Input
            id="invitation-expires-at"
            type="datetime-local"
            value={expiresAt}
            onChange={(event) => setExpiresAt(event.target.value)}
          />
        </div>
        <Button type="submit" className="bg-gold sm:col-span-2 sm:w-fit" disabled={creating}>
          {creating ? t("admin.invitationCreating") : t("admin.invitationCreate")}
        </Button>
      </form>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("admin.loading")}</p>
      ) : loadFailed ? (
        <p className="rounded-xl border border-destructive/40 p-8 text-center text-sm text-destructive">
          {t("error.server")}
        </p>
      ) : invitations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {t("admin.noInvitations")}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {invitations.map((invitation) => {
            const expired =
              invitation.expiresAt !== null && Date.parse(invitation.expiresAt) <= Date.now();
            const exhausted = invitation.remainingUses === 0;
            const status = invitation.revokedAt
              ? "revoked"
              : expired
                ? "expired"
                : exhausted
                  ? "exhausted"
                  : "active";
            return (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <code className="font-semibold tracking-wide">{invitation.code}</code>
                  <p className="text-xs text-muted-foreground">
                    {t("admin.invitationUses")}: {invitation.usesCount} /{" "}
                    {invitation.maxUses ?? "∞"}
                    {" · "}
                    {t("admin.invitationRemaining")}: {invitation.remainingUses ?? "∞"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("admin.invitationExpiresAt")}:{" "}
                    {invitation.expiresAt
                      ? fmtDateTime(invitation.expiresAt, lang)
                      : t("admin.never")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                    {t(`admin.invitationStatus.${status}` as TranslationKey)}
                  </span>
                  {!invitation.revokedAt && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      disabled={revokingId === invitation.id}
                      onClick={() => void revokeInvitation(invitation)}
                    >
                      {revokingId === invitation.id
                        ? t("admin.loading")
                        : t("admin.invitationRevoke")}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page <= 1}
          onClick={() => setPage((current) => current - 1)}
        >
          {t("common.previous")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t("common.page")} {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page >= totalPages}
          onClick={() => setPage((current) => current + 1)}
        >
          {t("common.next")}
        </Button>
      </div>
    </div>
  );
}

type AuditEntry = {
  action: string;
  targetType: string;
  targetId: number | null;
  actorId: string | null;
  createdAt: string;
};

type AdminStats = {
  membersByRole: Record<string, number>;
  membersByStatus: Record<string, number>;
  postsLast7Days: number;
  activePapyrusSubscribers: number;
  paidOrdersThisMonth: number;
  simulatedRevenueThisMonth: string;
  currency: string;
};

function AuditPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: "en" | "fr" }) {
  const perPage = 10;
  const emptyFilters = { actor: "", action: "", target_type: "", from: "", to: "" };
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(emptyFilters);
  const [draft, setDraft] = useState(emptyFilters);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const result = await api.getPage<AuditEntry>(`/admin/audit?${params.toString()}`);
      setEntries(result.data);
      setTotal(Number(result.meta?.["total"] ?? 0));
      setTotalPages(Number(result.meta?.["totalPages"] ?? 1));
    } catch (error) {
      setLoadFailed(true);
      toast.error(apiErrorText(t, error));
    } finally {
      setLoading(false);
    }
  }, [filters, page, t]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setFilters({
      actor: draft.actor.trim(),
      action: draft.action.trim(),
      target_type: draft.target_type.trim(),
      from: draft.from,
      to: draft.to,
    });
  };

  const clearFilters = () => {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <form
        className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={applyFilters}
      >
        <div>
          <Label htmlFor="audit-actor">{t("admin.auditActor")}</Label>
          <Input
            id="audit-actor"
            value={draft.actor}
            onChange={(event) => setDraft({ ...draft, actor: event.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="audit-action">{t("admin.auditAction")}</Label>
          <Input
            id="audit-action"
            value={draft.action}
            onChange={(event) => setDraft({ ...draft, action: event.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="audit-target">{t("admin.auditTargetType")}</Label>
          <Input
            id="audit-target"
            value={draft.target_type}
            onChange={(event) => setDraft({ ...draft, target_type: event.target.value })}
            placeholder={t("admin.auditTargetTypePlaceholder")}
          />
        </div>
        <div>
          <Label htmlFor="audit-from">{t("admin.auditFromUtc")}</Label>
          <Input
            id="audit-from"
            type="date"
            value={draft.from}
            onChange={(event) => setDraft({ ...draft, from: event.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="audit-to">{t("admin.auditToUtc")}</Label>
          <Input
            id="audit-to"
            type="date"
            value={draft.to}
            onChange={(event) => setDraft({ ...draft, to: event.target.value })}
          />
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit">{t("admin.applyFilters")}</Button>
          <Button type="button" variant="outline" onClick={clearFilters}>
            {t("admin.clearFilters")}
          </Button>
        </div>
      </form>

      <p className="text-sm text-muted-foreground">
        {t("admin.auditEntries")}: {total}
      </p>
      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("admin.loading")}</p>
      ) : loadFailed ? (
        <p className="rounded-xl border border-destructive/40 p-8 text-center text-sm text-destructive">
          {t("error.server")}
        </p>
      ) : entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {t("admin.auditEmpty")}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {entries.map((entry, index) => (
            <li
              key={`${entry.createdAt}-${entry.action}-${entry.targetId}-${index}`}
              className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center"
            >
              <span className="font-medium">{entry.action}</span>
              <span className="text-sm text-muted-foreground">
                {t("admin.auditActor")}: {entry.actorId ?? "—"}
              </span>
              <span className="text-sm text-muted-foreground">
                {t("admin.auditTarget")}: {entry.targetType}{" "}
                {entry.targetId === null ? "" : `#${entry.targetId}`}
              </span>
              <time className="text-xs text-muted-foreground">
                {fmtDateTime(entry.createdAt, lang)}
              </time>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page <= 1}
          onClick={() => setPage((current) => current - 1)}
        >
          {t("common.previous")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t("common.page")} {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page >= totalPages}
          onClick={() => setPage((current) => current + 1)}
        >
          {t("common.next")}
        </Button>
      </div>
    </div>
  );
}

function AdminStatsPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: "en" | "fr" }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    void api
      .get<AdminStats>("/admin/stats")
      .then((result) => {
        if (active) setStats(result);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadFailed(true);
        toast.error(apiErrorText(t, error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryCount, t]);

  if (loading)
    return <p className="py-8 text-center text-sm text-muted-foreground">{t("admin.loading")}</p>;
  if (loadFailed || !stats)
    return (
      <div className="space-y-3 rounded-xl border border-destructive/40 p-8 text-center">
        <p className="text-sm text-destructive">{t("error.server")}</p>
        <Button variant="outline" onClick={() => setRetryCount((count) => count + 1)}>
          {t("admin.retry")}
        </Button>
      </div>
    );

  const revenue = new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-US", {
    style: "currency",
    currency: stats.currency,
  }).format(Number(stats.simulatedRevenueThisMonth));
  const metrics = [
    ["admin.postsLast7Days", stats.postsLast7Days],
    ["admin.papyrusSubscribers", stats.activePapyrusSubscribers],
    ["admin.paidOrdersThisMonth", stats.paidOrdersThisMonth],
    ["admin.simulatedRevenueThisMonth", revenue],
  ] as const;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">{t(label)}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <StatsBreakdown
          title={t("admin.membersByRole")}
          values={stats.membersByRole}
          t={t}
          prefix="role"
        />
        <StatsBreakdown
          title={t("admin.membersByStatus")}
          values={stats.membersByStatus}
          t={t}
          prefix="admin.status"
        />
      </div>
      <p className="text-xs text-muted-foreground">{t("admin.statsUpdatedOnLoad")}</p>
    </div>
  );
}

function StatsBreakdown({
  title,
  values,
  t,
  prefix,
}: {
  title: string;
  values: Record<string, number>;
  t: (key: TranslationKey) => string;
  prefix: "role" | "admin.status";
}) {
  const knownKeys: Record<string, TranslationKey> = {
    member: "role.member",
    premium: "role.premium",
    admin: "role.admin",
    ellene: "role.ellene",
    active: "admin.status.active",
    suspended: "admin.status.suspended",
    removed: "admin.status.removed",
  };
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {Object.keys(values).length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("admin.statsEmpty")}</p>
      ) : (
        <ul className="space-y-2">
          {Object.entries(values).map(([key, count]) => (
            <li key={key} className="flex justify-between gap-3 text-sm">
              <span>{knownKeys[key] ? t(knownKeys[key]) : key}</span>
              <span className="font-medium tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MemberAccessEditor({
  member,
  badgeCatalog,
  canManageRole,
  t,
  onSave,
}: {
  member: Member & { status?: string };
  badgeCatalog: string[];
  canManageRole: boolean;
  t: (key: TranslationKey) => string;
  onSave: (changes: { role?: string; badges?: string[] }) => void;
}) {
  const [role, setRole] = useState<"member" | "admin">(
    member.role === "admin" ? "admin" : "member",
  );
  const [badges, setBadges] = useState(member.badges);
  return (
    <details className="relative">
      <summary className="cursor-pointer list-none rounded-md px-2 py-1 text-xs text-primary hover:bg-muted">
        {t("admin.access")}
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-64 space-y-3 rounded-lg border border-border bg-popover p-3 shadow-lg">
        {canManageRole && member.role !== "premium" && (
          <div className="space-y-1">
            <Label>{t("admin.role")}</Label>
            <Select value={role} onValueChange={(value) => setRole(value as "member" | "admin")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="member">{t("role.member")}</SelectItem>
                <SelectItem value="admin">{t("role.admin")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        {member.role === "premium" && (
          <p className="text-xs text-muted-foreground">{t("admin.premiumManaged")}</p>
        )}
        <div className="space-y-2">
          <Label>{t("admin.badges")}</Label>
          <div className="max-h-40 space-y-2 overflow-y-auto">
            {badgeCatalog.map((badge) => (
              <label key={badge} className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={badges.includes(badge)}
                  onCheckedChange={(checked) =>
                    setBadges((current) =>
                      checked ? [...current, badge] : current.filter((item) => item !== badge),
                    )
                  }
                />
                {t(`badge.${badge}` as TranslationKey)}
              </label>
            ))}
          </div>
        </div>
        <Button
          size="sm"
          className="w-full"
          onClick={() =>
            onSave({ ...(canManageRole && member.role !== "premium" ? { role } : {}), badges })
          }
        >
          {t("admin.saveAccess")}
        </Button>
      </div>
    </details>
  );
}
