import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDate, fmtDateTime, pageHead } from "@/lib/format";
import type { Member, Post } from "@/data/types";
import { Avatar, MemberName, PageHeader } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/admin")({
  head: () => pageHead("Administration", "Manage MASRI HEAT members, content, events and polls."),
  component: Admin,
});

function Admin() {
  const { t, isAdmin, role, state, refresh, getMember, me } = useStore();
  const [adminMembers, setAdminMembers] = useState<(Member & { status?: string })[]>([]);
  const [moderationPosts, setModerationPosts] = useState<Post[]>([]);
  const [ev, setEv] = useState({ title: "", date: "", description: "" });
  const [poll, setPoll] = useState({ question: "", options: "" });
  const [official, setOfficial] = useState({ title: "", body: "" });
  const loadAdmin = useCallback(async () => {
    const [memberList, queue] = await Promise.all([
      api.getPage<Member & { status?: string }>("/admin/members?per_page=100"),
      api.getPage<Post>("/admin/moderation/posts?per_page=100"),
    ]);
    setAdminMembers(memberList.data);
    setModerationPosts(queue.data);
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
          {role === "ellene" && (
            <TabsTrigger value="official">{t("admin.ellenePanel")}</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="members">
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {adminMembers.map((m) => {
              const suspended = m.status === "suspended";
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
                        {suspended && (
                          <span className="text-xs text-destructive">· {t("admin.suspend")}</span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{t(`role.${m.role}`)}</div>
                    </div>
                  </div>
                  {m.role !== "ellene" && m.id !== me?.id && (
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          void api
                            .patch(`/admin/members/${m.id}`, {
                              status: suspended ? "active" : "suspended",
                            })
                            .then(done)
                            .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                        }}
                      >
                        {suspended ? t("admin.approve") : t("admin.suspend")}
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
