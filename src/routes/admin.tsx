import { languages } from "@/i18n/languages";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type FormEvent, type WheelEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  CircleCheck,
  KeyRound,
  Pencil,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { scrollToAndHighlight } from "@/lib/use-hash-highlight";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDate, fmtDateTime, fmtMoney, pageHead } from "@/lib/format";
import type { EventItem, Invitation, Member, Poll, Post } from "@/data/types";
import { withMemberAvatar } from "@/data/member-avatars";
import type { TranslationKey } from "@/i18n/en";
import { Avatar, MemberName, PageHeader } from "@/components/mh/ui";
import { useConfirmAction } from "@/components/mh/confirmation-context";
import { MemberEditDialog, type AdminMember } from "@/components/mh/member-edit-dialog";
import { EventEditDialog } from "@/components/mh/event-edit-dialog";
import { MediaPreview } from "@/components/mh/media-preview";
import { EventDateTimeField } from "@/components/mh/event-date-time-field";
import { LanguageManagerPanel } from "@/components/mh/language-manager-panel";
import { BadgeManagerPanel } from "@/components/mh/badge-manager-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PendingBadge } from "@/components/mh/pending-badge";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/admin")({
  head: () =>
    pageHead("The Pharaoh’s Eye", "Manage MASRI HEAT members, content, events and polls."),
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search["tab"] === "string" ? search["tab"] : "",
    order: typeof search["order"] === "string" ? search["order"] : "",
    member: typeof search["member"] === "string" ? search["member"] : "",
    status: typeof search["status"] === "string" ? search["status"] : "",
    focus: typeof search["focus"] === "string" ? search["focus"] : "",
    kind: typeof search["kind"] === "string" ? search["kind"] : "",
    q: typeof search["q"] === "string" ? search["q"] : "",
  }),
  component: Admin,
});

const ADMIN_LAST_TAB_KEY = "masri-heat-admin-last-tab";
const ADMIN_TAB_IDS = [
  "members",
  "moderation",
  "events",
  "polls",
  "invitations",
  "audit",
  "stats",
  "shop",
  "plans",
  "languages",
  "home",
  "badges",
  "official",
];

function Admin() {
  const { t, isAdmin, role, lang, homeTabChoices, events, polls, refresh, getMember, me } =
    useStore((store) => ({
      t: store.t,
      isAdmin: store.isAdmin,
      role: store.role,
      lang: store.state.lang,
      homeTabChoices: store.state.homeTabs,
      events: store.state.events,
      polls: store.state.polls,
      refresh: store.refresh,
      getMember: store.getMember,
      me: store.me,
    }));
  const translateRef = useRef(t);
  translateRef.current = t;
  const search = Route.useSearch();
  const confirm = useConfirmAction();
  const [adminMembers, setAdminMembers] = useState<AdminMember[]>([]);
  const [badgeCatalog, setBadgeCatalog] = useState<string[]>([]);
  const [editingMember, setEditingMember] = useState<AdminMember | null>(null);
  const [ev, setEv] = useState({ title: "", date: "", description: "" });
  const [poll, setPoll] = useState({ question: "", options: "" });
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editingPoll, setEditingPoll] = useState<Poll | null>(null);
  const [official, setOfficial] = useState({ title: "", body: "" });
  const [activeTab, setActiveTab] = useState(() => {
    const defaultTab = role === "ellene" ? "official" : "members";
    if (typeof window === "undefined") return defaultTab;
    try {
      const lastTab = window.localStorage.getItem(ADMIN_LAST_TAB_KEY);
      if (
        lastTab &&
        ADMIN_TAB_IDS.includes(lastTab) &&
        (lastTab !== "official" || role === "ellene")
      ) {
        return lastTab;
      }
    } catch {
      // Storage is optional; use the role-specific default.
    }
    return defaultTab;
  });
  const [inviteHelpOpen, setInviteHelpOpen] = useState(false);
  const [addMemberStep, setAddMemberStep] = useState<"choose" | "create" | "created">("choose");
  const [newMember, setNewMember] = useState({ name: "", email: "", country: "" });
  const [setupLink, setSetupLink] = useState("");
  const [creatingMember, setCreatingMember] = useState(false);
  const previewTabIndex = useRef(0);
  const previewPositionRef = useRef<HTMLSpanElement>(null);
  const previousTitleRef = useRef<HTMLButtonElement>(null);
  const nextTitleRef = useRef<HTMLButtonElement>(null);
  const [tabMenuOpen, setTabMenuOpen] = useState(false);
  const tabTouchStart = useRef<{ x: number; y: number } | null>(null);
  const [homeTabs, setHomeTabs] = useState(homeTabChoices);
  useEffect(() => setHomeTabs(homeTabChoices), [homeTabChoices]);
  useEffect(() => {
    if (
      [
        "members",
        "moderation",
        "events",
        "polls",
        "invitations",
        "audit",
        "stats",
        "shop",
        "plans",
        "languages",
        "home",
        "badges",
        "official",
      ].includes(search.tab)
    ) {
      setActiveTab(search.tab);
    }
  }, [search.tab]);
  useEffect(() => {
    if (!ADMIN_TAB_IDS.includes(activeTab) || (activeTab === "official" && role !== "ellene"))
      return;
    try {
      window.localStorage.setItem(ADMIN_LAST_TAB_KEY, activeTab);
    } catch {
      // Storage is optional.
    }
  }, [activeTab, role]);
  useEffect(() => {
    if (!search.member || adminMembers.length === 0) return undefined;
    const target = document.getElementById(`admin-member-${search.member}`);
    if (target) return scrollToAndHighlight(target);
    return undefined;
  }, [adminMembers, search.member]);
  const loadAdmin = useCallback(async () => {
    const badgesRequest = api
      .get<string[]>("/admin/badges")
      .then(setBadgeCatalog)
      .catch((error: unknown) => toast.error(apiErrorText(translateRef.current, error)));
    const memberList = await api.getPage<AdminMember>("/admin/members?per_page=100");
    setAdminMembers(memberList.data.map(withMemberAvatar));
    await badgesRequest;
  }, []);
  useEffect(() => {
    if (isAdmin) void loadAdmin();
  }, [isAdmin, loadAdmin]);
  const done = () => {
    void Promise.all([refresh(), loadAdmin()]);
    toast.success(t("admin.saved"));
  };
  const moveHomeTab = (id: string, direction: -1 | 1) => {
    setHomeTabs((current) => {
      const from = current.indexOf(id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      const [tab] = next.splice(from, 1);
      if (!tab) return current;
      next.splice(to, 0, tab);
      return next;
    });
  };
  const adminTabs = [
    ["members", "admin.members"],
    ["moderation", "admin.moderation"],
    ["events", "admin.events"],
    ["polls", "admin.polls"],
    ["invitations", "admin.invitations"],
    ["audit", "admin.audit"],
    ["stats", "admin.stats"],
    ["shop", "admin.shop"],
    ["plans", "admin.premiumPlans"],
    ["languages", "admin.languagesTab"],
    ["home", "admin.homeTabs"],
    ["badges", "admin.badgeManager"],
    ...(role === "ellene" ? [["official", "admin.ellenePanel"]] : []),
  ] as const;
  const longestAdminTabLabel = adminTabs
    .map(([, key]) => t(key as TranslationKey).toLocaleUpperCase())
    .reduce((longest, label) => (label.length > longest.length ? label : longest), "");
  const adminTabMenuMinWidth = `calc(${Math.ceil(longestAdminTabLabel.length * 1.1)}ch + 3rem)`;
  const activeTabIndex = Math.max(
    0,
    adminTabs.findIndex(([value]) => value === activeTab),
  );
  const navDisplayIndex = tabMenuOpen ? previewTabIndex.current : activeTabIndex;
  const previousAdminTab = adminTabs[navDisplayIndex - 1];
  const nextAdminTab =
    adminTabs[navDisplayIndex + 1] ??
    (navDisplayIndex === adminTabs.length - 1 ? adminTabs[0] : undefined);
  const updateNavPreview = (index: number) => {
    const nextIndex = Math.max(0, Math.min(adminTabs.length - 1, index));
    if (previewTabIndex.current === nextIndex) return;
    previewTabIndex.current = nextIndex;
    const previous = adminTabs[nextIndex - 1];
    const next =
      adminTabs[nextIndex + 1] ?? (nextIndex === adminTabs.length - 1 ? adminTabs[0] : undefined);
    if (previewPositionRef.current)
      previewPositionRef.current.textContent = `${nextIndex + 1}/${adminTabs.length}`;
    if (previousTitleRef.current) {
      previousTitleRef.current.textContent = previous ? t(previous[1] as TranslationKey) : "";
      previousTitleRef.current.classList.toggle("invisible", !previous);
      previousTitleRef.current.tabIndex = previous ? 0 : -1;
      previousTitleRef.current.setAttribute("aria-hidden", String(!previous));
    }
    if (nextTitleRef.current) {
      nextTitleRef.current.textContent = next ? t(next[1] as TranslationKey) : "";
      nextTitleRef.current.setAttribute(
        "aria-label",
        t(nextIndex === adminTabs.length - 1 ? "admin.firstTab" : "admin.nextTab"),
      );
    }
  };
  const changeAdminTabBy = (direction: -1 | 1) => {
    const next =
      direction === 1 && activeTabIndex === adminTabs.length - 1
        ? 0
        : Math.max(0, Math.min(adminTabs.length - 1, activeTabIndex + direction));
    const tab = adminTabs[next];
    if (tab) {
      setActiveTab(tab[0]);
      updateNavPreview(next);
    }
  };
  const previewTabFromScroll = (event: WheelEvent<HTMLDivElement>) => {
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    const content = event.currentTarget;
    window.requestAnimationFrame(() => {
      const viewport = content.querySelector<HTMLElement>("[data-radix-select-viewport]");
      if (!viewport) return;
      const middle = viewport.getBoundingClientRect().top + viewport.clientHeight / 2;
      const options = [...viewport.querySelectorAll<HTMLElement>('[role="option"]')];
      const selectedIndex = options.findIndex((option) => {
        const bounds = option.getBoundingClientRect();
        return middle >= bounds.top && middle <= bounds.bottom;
      });
      if (selectedIndex >= 0) updateNavPreview(selectedIndex);
    });
  };
  const createMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creatingMember) return;
    setCreatingMember(true);
    try {
      const result = await api.post<{ member: AdminMember; resetToken: string }>("/admin/members", {
        name: newMember.name.trim(),
        email: newMember.email.trim(),
        country: newMember.country.trim(),
      });
      setAdminMembers((current) =>
        [...current, result.member].sort((a, b) => {
          const order = (member: AdminMember) =>
            member.role === "ellene" ? 0 : member.role === "admin" ? 1 : 2;
          return order(a) - order(b) || a.displayName.localeCompare(b.displayName);
        }),
      );
      setSetupLink(
        `${window.location.origin}/reset-password?token=${encodeURIComponent(result.resetToken)}`,
      );
      setAddMemberStep("created");
      toast.success(t("admin.memberCreated"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setCreatingMember(false);
    }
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
      <PageHeader
        title={t("admin.title")}
        subtitle={t("admin.subtitle")}
        onTitleClick={() => {
          setActiveTab(adminTabs[0][0]);
          updateNavPreview(0);
          setTabMenuOpen(false);
        }}
      />
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (touch) tabTouchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = tabTouchStart.current;
          const touch = event.changedTouches[0];
          tabTouchStart.current = null;
          if (!start || !touch) return;
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) >= 70 && Math.abs(dy) < 50) changeAdminTabBy(dx < 0 ? 1 : -1);
        }}
      >
        <div className="sticky top-16 z-20 -mx-4 mb-4 flex items-center gap-2 border-y border-border bg-background/95 px-4 py-2 shadow-lg backdrop-blur-md">
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Select
              value={activeTab}
              onOpenChange={(open) => {
                setTabMenuOpen(open);
                if (open) updateNavPreview(activeTabIndex);
              }}
              onValueChange={(value) => {
                setActiveTab(value);
                updateNavPreview(
                  Math.max(
                    0,
                    adminTabs.findIndex(([tab]) => tab === value),
                  ),
                );
              }}
            >
              <SelectTrigger className="h-7 w-max min-w-0 border-accent bg-accent px-2 text-[10px] font-semibold uppercase text-accent-foreground hover:bg-accent sm:h-9 sm:px-3 sm:text-sm">
                <SelectValue />
                <span
                  aria-hidden="true"
                  className="invisible h-0 whitespace-nowrap text-[10px] uppercase sm:text-sm"
                >
                  {longestAdminTabLabel}
                </span>
              </SelectTrigger>
              <SelectContent
                className="text-[10px] sm:text-sm"
                style={{ minWidth: adminTabMenuMinWidth }}
                onWheel={previewTabFromScroll}
              >
                {adminTabs.map(([value, key], index) => (
                  <SelectItem
                    key={value}
                    value={value}
                    className={`text-[10px] uppercase transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground sm:text-sm ${value === activeTab ? "bg-accent text-accent-foreground" : ""}`}
                    onFocus={() => {
                      if (window.matchMedia("(min-width: 1024px)").matches) updateNavPreview(index);
                    }}
                    onPointerMove={() => {
                      if (window.matchMedia("(min-width: 1024px)").matches) {
                        updateNavPreview(index);
                      }
                    }}
                  >
                    {t(key as TranslationKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span
              ref={previewPositionRef}
              className="shrink-0 text-xs tabular-nums text-muted-foreground"
            >
              {navDisplayIndex + 1}/{adminTabs.length}
            </span>
          </div>
          <div className="flex min-w-0 flex-1 justify-center">
            {activeTab === "members" && (
              <Button
                type="button"
                variant="outline"
                className="h-7 shrink-0 border-primary/40 px-1.5 text-primary sm:h-9 sm:px-3"
                aria-label={t("admin.add")}
                title={t("admin.add")}
                onClick={() => {
                  setAddMemberStep("choose");
                  setInviteHelpOpen(true);
                }}
              >
                <UserPlus className="size-3.5 sm:size-4 lg:mr-2" />
                <span className="hidden lg:inline">{t("admin.add")}</span>
              </Button>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              ref={previousTitleRef}
              type="button"
              className={`hidden h-8 max-w-24 cursor-pointer items-center truncate rounded-md border border-transparent px-2 text-right text-xs uppercase text-muted-foreground transition-colors hover:border-input hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:inline-flex sm:h-9 lg:max-w-36 ${previousAdminTab ? "" : "invisible"}`}
              aria-label={t("admin.previousTab")}
              tabIndex={previousAdminTab ? 0 : -1}
              aria-hidden={!previousAdminTab}
              onClick={() => changeAdminTabBy(-1)}
            >
              {previousAdminTab ? t(previousAdminTab[1] as TranslationKey) : ""}
            </button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-7 shrink-0 sm:size-9"
              disabled={activeTabIndex === 0}
              aria-label={t("admin.previousTab")}
              onClick={() => changeAdminTabBy(-1)}
            >
              <ArrowUp className="-rotate-90" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-7 shrink-0 sm:size-9"
              aria-label={t(
                activeTabIndex === adminTabs.length - 1 ? "admin.firstTab" : "admin.nextTab",
              )}
              onClick={() => changeAdminTabBy(1)}
            >
              {activeTabIndex === adminTabs.length - 1 ? (
                <RotateCcw />
              ) : (
                <ArrowDown className="-rotate-90" />
              )}
            </Button>
            <button
              ref={nextTitleRef}
              type="button"
              className="hidden h-8 max-w-24 cursor-pointer items-center truncate rounded-md border border-transparent px-2 text-xs uppercase text-muted-foreground transition-colors hover:border-input hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:inline-flex sm:h-9 lg:max-w-36"
              aria-label={t(
                navDisplayIndex === adminTabs.length - 1 ? "admin.firstTab" : "admin.nextTab",
              )}
              onClick={() => changeAdminTabBy(1)}
            >
              {nextAdminTab ? t(nextAdminTab[1] as TranslationKey) : ""}
            </button>
          </div>
        </div>{" "}
        {activeTab === "members" && (
          <TabsContent value="members">
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {adminMembers.map((m) => {
                const inactive = m.status !== "active";
                const isStaff = m.role === "admin" || m.role === "ellene";
                return (
                  <li
                    key={m.id}
                    id={`admin-member-${m.id}`}
                    className={`flex min-w-0 items-center gap-2 px-3 py-3 transition-colors sm:gap-4 sm:px-4 ${search.member === m.id ? "rounded-lg ring-2 ring-primary bg-primary/10" : ""}`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar member={m} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          <MemberName member={m} />
                        </div>
                        <div className="text-xs text-muted-foreground">
                          @{m.username}
                          {inactive && (
                            <span className="text-destructive">
                              {` (${t(`admin.status.${m.status}` as TranslationKey)})`}
                            </span>
                          )}
                          {` · ${t(`role.${m.role}`)}`}
                        </div>
                      </div>
                    </div>
                    {(isStaff ? m.id === me?.id : m.id !== me?.id) && (
                      <div className="ml-auto flex shrink-0 items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          aria-label={t("admin.access")}
                          title={t("admin.access")}
                          onClick={() => setEditingMember(m)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        {!isStaff && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8"
                              aria-label={inactive ? t("admin.activate") : t("admin.suspend")}
                              title={inactive ? t("admin.activate") : t("admin.suspend")}
                              onClick={async () => {
                                if (!(await confirm())) return;
                                void api
                                  .patch(`/admin/members/${m.id}`, {
                                    status: inactive ? "active" : "suspended",
                                  })
                                  .then(done)
                                  .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                              }}
                            >
                              {inactive ? (
                                <CircleCheck className="size-4" />
                              ) : (
                                <Ban className="size-4" />
                              )}
                            </Button>
                            {m.status !== "removed" && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-8 text-destructive"
                                aria-label={t("admin.remove")}
                                title={t("admin.remove")}
                                onClick={async () => {
                                  if (!(await confirm({ destructive: true }))) return;
                                  void api
                                    .patch(`/admin/members/${m.id}`, { status: "removed" })
                                    .then(done)
                                    .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                                }}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </TabsContent>
        )}
        {activeTab === "moderation" && (
          <TabsContent value="moderation">
            <ModerationPanel
              t={t}
              lang={lang}
              onChanged={done}
              focusId={search.focus}
              focusKind={search.kind}
              pendingOnly={search.status === "pending"}
            />
          </TabsContent>
        )}
        {activeTab === "events" && (
          <TabsContent value="events">
            <form
              className="mb-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!ev.title || !ev.date) return;
                if (!(await confirm())) return;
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
              <EventDateTimeField
                label={t("admin.eventDate")}
                value={ev.date}
                onChange={(date) => setEv({ ...ev, date })}
              />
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
              {[...events]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((e) => (
                  <li key={e.id} className="rounded-lg border border-border px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-medium">{e.title}</span>
                        <span className="ml-2 text-muted-foreground">
                          {fmtDateTime(e.date, lang)}
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          {t("admin.eventRsvpCount", { count: e.attendees })}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditingEvent(e)}>
                          {Date.parse(e.date) > Date.now() &&
                          e.status !== "completed" &&
                          e.status !== "cancelled"
                            ? t("admin.edit")
                            : t("events.eventDetails")}
                        </Button>
                        {Date.parse(e.date) > Date.now() &&
                          e.status !== "completed" &&
                          e.status !== "cancelled" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive"
                              onClick={async () => {
                                if (
                                  !(await confirm({
                                    description: t("admin.confirmCancelEvent"),
                                    destructive: true,
                                  }))
                                )
                                  return;
                                void api
                                  .delete(`/events/${e.id}`)
                                  .then(done)
                                  .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                              }}
                            >
                              {t("admin.cancelEvent")}
                            </Button>
                          )}
                      </div>
                    </div>
                  </li>
                ))}
            </ul>
          </TabsContent>
        )}
        {activeTab === "polls" && (
          <TabsContent value="polls">
            <form
              className="mb-6 space-y-3 rounded-xl border border-border bg-card p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const opts = poll.options
                  .split("\n")
                  .map((o) => o.trim())
                  .filter(Boolean);
                if (!poll.question || opts.length < 2) return;
                if (!(await confirm())) return;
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
              {polls.map((p) => {
                const votes = p.options.reduce((total, option) => total + option.votes, 0);
                return (
                  <li key={p.id} className="rounded-lg border border-border px-4 py-3 text-sm">
                    {editingPoll?.id === p.id ? (
                      <form
                        className="grid gap-3"
                        onSubmit={async (event) => {
                          event.preventDefault();
                          if (!editingPoll.question.trim() || !editingPoll.closesAt) return;
                          if (
                            votes === 0 &&
                            editingPoll.options.filter((option) => option.label.trim()).length < 2
                          ) {
                            toast.error(t("error.validation"));
                            return;
                          }
                          if (!(await confirm())) return;
                          const body: {
                            question: string;
                            closesAt: string;
                            options?: { label: string }[];
                          } = {
                            question: editingPoll.question,
                            closesAt: new Date(editingPoll.closesAt).toISOString(),
                          };
                          if (votes === 0) {
                            body.options = editingPoll.options
                              .map((option) => option.label.trim())
                              .filter(Boolean)
                              .map((label) => ({ label }));
                          }
                          void api
                            .patch(`/polls/${p.id}`, body)
                            .then(() => {
                              setEditingPoll(null);
                              done();
                            })
                            .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                        }}
                      >
                        <Input
                          aria-label={t("admin.pollQuestion")}
                          value={editingPoll.question}
                          onChange={(event) =>
                            setEditingPoll({ ...editingPoll, question: event.target.value })
                          }
                        />
                        <Input
                          aria-label={t("admin.pollClosesAt")}
                          type="datetime-local"
                          value={toLocalDateTimeInput(editingPoll.closesAt)}
                          onChange={(event) =>
                            setEditingPoll({ ...editingPoll, closesAt: event.target.value })
                          }
                        />
                        {votes === 0 ? (
                          <Textarea
                            aria-label={t("admin.pollOptionsEdit")}
                            value={editingPoll.options.map((option) => option.label).join("\n")}
                            onChange={(event) =>
                              setEditingPoll({
                                ...editingPoll,
                                options: event.target.value.split("\n").map((label, index) => ({
                                  id: String.fromCharCode(97 + index),
                                  label,
                                  votes: 0,
                                })),
                              })
                            }
                          />
                        ) : (
                          <p className="text-muted-foreground">
                            {t("admin.pollOptionsLocked", { count: votes })}
                          </p>
                        )}
                        <div className="flex gap-2">
                          <Button type="submit" size="sm">
                            {t("admin.saveChanges")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingPoll(null)}
                          >
                            {t("admin.cancelEdit")}
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-medium">{p.question}</span>
                          <span className="ml-2 text-muted-foreground">
                            {p.closed ? t("admin.pollClosed") : t("admin.pollOpen")}
                          </span>
                          <span className="ml-2 text-muted-foreground">
                            {t("admin.pollVoteCount", { count: votes })}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => setEditingPoll(p)}>
                            {t("admin.edit")}
                          </Button>
                          {!p.closed && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                if (!(await confirm())) return;
                                void api
                                  .patch(`/polls/${p.id}`, { closed: true })
                                  .then(done)
                                  .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                              }}
                            >
                              {t("admin.closePoll")}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={async () => {
                              if (
                                !(await confirm({
                                  description: t("admin.confirmDeletePoll"),
                                  destructive: true,
                                }))
                              )
                                return;
                              void api
                                .delete(`/polls/${p.id}`)
                                .then(done)
                                .catch((error: unknown) => toast.error(apiErrorText(t, error)));
                            }}
                          >
                            {t("admin.deletePoll")}
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </TabsContent>
        )}
        {activeTab === "invitations" && (
          <TabsContent value="invitations">
            <InvitationsPanel t={t} lang={lang} />
          </TabsContent>
        )}
        {activeTab === "audit" && (
          <TabsContent value="audit">
            <AuditPanel t={t} lang={lang} />
          </TabsContent>
        )}
        {activeTab === "stats" && (
          <TabsContent value="stats">
            <AdminStatsPanel t={t} lang={lang} />
          </TabsContent>
        )}
        {activeTab === "shop" && (
          <TabsContent value="shop">
            <AdminShopPanel t={t} lang={lang} focusOrderId={search.order} />
          </TabsContent>
        )}
        {activeTab === "plans" && (
          <TabsContent value="plans">
            <AdminPlansPanel t={t} lang={lang} />
          </TabsContent>
        )}
        {activeTab === "languages" && (
          <TabsContent value="languages">
            <LanguageManagerPanel />
          </TabsContent>
        )}
        {activeTab === "badges" && (
          <TabsContent value="badges">
            <BadgeManagerPanel />
          </TabsContent>
        )}
        {activeTab === "home" && (
          <TabsContent value="home">
            <section className="space-y-4 rounded-xl border border-border bg-card p-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-gold">
                  {t("admin.homeTabs")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("admin.homeTabsHelp")}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {(
                  [
                    ["wall", "nav.wall"],
                    ["ellene", "nav.ellene"],
                    ["newsletters", "nav.newsletters"],
                    ["members", "nav.members"],
                    ["events", "nav.events"],
                    ["gallery", "nav.gallery"],
                    ["shop", "nav.shop"],
                    ["oracle", "nav.oracle"],
                    ["membership", "nav.membership"],
                  ] as const
                ).map(([id, label]) => {
                  const index = homeTabs.indexOf(id);
                  const selected = index >= 0;
                  return (
                    <div
                      key={id}
                      className="flex min-w-0 items-center gap-2 rounded-lg border border-border p-3"
                    >
                      <label className="flex min-w-0 flex-1 items-center gap-2">
                        <Checkbox
                          checked={selected}
                          disabled={!selected && homeTabs.length >= 5}
                          onCheckedChange={(checked) =>
                            setHomeTabs((current) =>
                              checked
                                ? current.length < 5
                                  ? [...current, id]
                                  : current
                                : current.filter((tab) => tab !== id),
                            )
                          }
                          aria-label={t(label)}
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">{t(label)}</span>
                      </label>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          disabled={!selected || index === 0}
                          aria-label={t("admin.homeTabMoveUp")}
                          onClick={() => moveHomeTab(id, -1)}
                        >
                          <ArrowUp />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          disabled={!selected || index === homeTabs.length - 1}
                          aria-label={t("admin.homeTabMoveDown")}
                          onClick={() => moveHomeTab(id, 1)}
                        >
                          <ArrowDown />
                        </Button>
                        <span className="w-12 text-right text-xs text-muted-foreground">
                          {selected ? t("admin.homeTabShown") : t("admin.homeTabHidden")}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={() =>
                    void api
                      .patch<string[]>("/admin/home-tabs", { tabs: homeTabs })
                      .then((saved) => {
                        setHomeTabs(saved);
                        void refresh();
                        toast.success(t("admin.saved"));
                      })
                      .catch((error: unknown) => toast.error(apiErrorText(t, error)))
                  }
                >
                  {t("admin.saveHomeTabs")}
                </Button>
              </div>
            </section>
          </TabsContent>
        )}
        {role === "ellene" && activeTab === "official" && (
          <TabsContent value="official">
            <form
              className="space-y-3 rounded-xl border border-primary/40 bg-card p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!official.title || !official.body) return;
                if (!(await confirm())) return;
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
      <Dialog
        open={inviteHelpOpen}
        onOpenChange={(open) => {
          setInviteHelpOpen(open);
          if (!open) {
            setAddMemberStep("choose");
            setNewMember({ name: "", email: "", country: "" });
            setSetupLink("");
          }
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {addMemberStep === "choose"
                ? t("admin.addMemberTitle")
                : addMemberStep === "create"
                  ? t("admin.createMember")
                  : t("admin.memberCreated")}
            </DialogTitle>
            <DialogDescription>
              {addMemberStep === "choose"
                ? t("admin.addMemberDescription")
                : addMemberStep === "create"
                  ? t("admin.createMemberHelp")
                  : t("admin.setupLinkExpires")}
            </DialogDescription>
          </DialogHeader>
          {addMemberStep === "choose" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                variant="outline"
                className="h-auto min-h-20 justify-start whitespace-normal p-4 text-left"
                onClick={() => {
                  setInviteHelpOpen(false);
                  setActiveTab("invitations");
                }}
              >
                <UserPlus className="mr-3 size-5 shrink-0" />
                <span>{t("admin.inviteMember")}</span>
              </Button>
              <Button
                className="h-auto min-h-20 justify-start whitespace-normal p-4 text-left"
                onClick={() => setAddMemberStep("create")}
              >
                <Pencil className="mr-3 size-5 shrink-0" />
                <span>{t("admin.createMember")}</span>
              </Button>
            </div>
          )}
          {addMemberStep === "create" && (
            <form className="space-y-4" onSubmit={(event) => void createMember(event)}>
              <div className="space-y-2">
                <Label htmlFor="new-member-name">{t("join.name")}</Label>
                <Input
                  id="new-member-name"
                  autoComplete="name"
                  maxLength={50}
                  required
                  value={newMember.name}
                  onChange={(event) => setNewMember({ ...newMember, name: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-member-email">{t("join.email")}</Label>
                <Input
                  id="new-member-email"
                  type="email"
                  autoComplete="email"
                  maxLength={190}
                  required
                  value={newMember.email}
                  onChange={(event) => setNewMember({ ...newMember, email: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-member-country">{t("join.country")}</Label>
                <Input
                  id="new-member-country"
                  maxLength={60}
                  required
                  value={newMember.country}
                  onChange={(event) => setNewMember({ ...newMember, country: event.target.value })}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAddMemberStep("choose")}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={creatingMember}>
                  {creatingMember ? t("common.loading") : t("admin.createMember")}
                </Button>
              </DialogFooter>
            </form>
          )}
          {addMemberStep === "created" && (
            <div className="space-y-3">
              <Label htmlFor="member-setup-link">{t("admin.setupLink")}</Label>
              <Input
                id="member-setup-link"
                readOnly
                value={setupLink}
                onFocus={(event) => event.target.select()}
              />
              <Button
                className="w-full"
                onClick={() => {
                  void navigator.clipboard.writeText(setupLink).then(
                    () => toast.success(t("admin.setupLinkCopied")),
                    () => toast.error(t("error.server")),
                  );
                }}
              >
                <KeyRound className="mr-2 size-4" />
                {t("admin.copySetupLink")}
              </Button>
            </div>
          )}
          {addMemberStep === "created" && (
            <DialogFooter>
              <Button onClick={() => setInviteHelpOpen(false)}>{t("common.close")}</Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
      <EventEditDialog
        event={editingEvent}
        readOnly={
          !!editingEvent &&
          (Date.parse(editingEvent.date) <= Date.now() ||
            editingEvent.status === "completed" ||
            editingEvent.status === "cancelled")
        }
        onClose={() => setEditingEvent(null)}
        onSaved={done}
      />
      {editingMember && (role === "admin" || role === "ellene") && (
        <MemberEditDialog
          key={`admin-${editingMember.id}`}
          member={editingMember}
          badgeCatalog={badgeCatalog}
          actorRole={role}
          staffSelf={editingMember.id === me?.id}
          mode="admin"
          open
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setEditingMember(null);
          }}
          onSaved={(updated) => {
            setEditingMember(updated);
            setAdminMembers((current) =>
              current.map((member) => (member.id === updated.id ? updated : member)),
            );
            void Promise.all([refresh(), loadAdmin()]);
          }}
        />
      )}
    </div>
  );
}

type AdminPlan = {
  code: "monthly" | "annual";
  name: string;
  amount: string;
  currency: string;
  interval: "month" | "year";
  isActive: boolean;
};

function AdminPlansPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: string }) {
  const confirm = useConfirmAction();
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [editing, setEditing] = useState<AdminPlan | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    const result = await api.get<AdminPlan[]>("/admin/plans");
    setPlans(result);
    setEditing((current) => current ?? result[0] ?? null);
  }, []);
  useEffect(() => {
    void load().catch((reason: unknown) => setError(apiErrorText(t, reason)));
  }, [load, t]);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing || saving) return;
    if (!(await confirm())) return;
    setSaving(true);
    setError("");
    try {
      const updated = await api.patch<AdminPlan>(`/admin/plans/${editing.code}`, {
        amount: editing.amount,
        currency: editing.currency,
        interval: editing.interval,
        isActive: editing.isActive,
      });
      setPlans((current) => current.map((plan) => (plan.code === updated.code ? updated : plan)));
      setEditing(updated);
      toast.success(t("admin.premiumPlanSaved"));
    } catch (reason) {
      setError(apiErrorText(t, reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">{t("admin.premiumPlans")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("admin.premiumPlanPolicy")}</p>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {plans.map((plan) => (
          <li key={plan.code} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <strong>
                {t(plan.code === "monthly" ? "membership.monthly" : "membership.annual")}
              </strong>
              <p className="text-sm text-muted-foreground">
                {fmtMoney(Number(plan.amount), lang)} /{" "}
                {t(plan.interval === "month" ? "admin.intervalMonth" : "admin.intervalYear")} ·{" "}
                {plan.isActive ? t("admin.premiumPlanActive") : t("admin.premiumPlanInactive")}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setEditing(plan)}>
              {t("admin.shopEdit")}
            </Button>
          </li>
        ))}
      </ul>
      {editing && (
        <form
          className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
          onSubmit={(event) => void save(event)}
        >
          <h3 className="font-semibold sm:col-span-2">
            {t(editing.code === "monthly" ? "membership.monthly" : "membership.annual")}
          </h3>
          <label className="text-sm">
            {t("admin.premiumPlanPrice")}
            <Input
              required
              type="number"
              min="0.01"
              max="99999999.99"
              step="0.01"
              value={editing.amount}
              onChange={(event) => setEditing({ ...editing, amount: event.target.value })}
            />
          </label>
          <label className="text-sm">
            {t("admin.premiumPlanCurrency")}
            <select
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"
              value={editing.currency}
              onChange={(event) => setEditing({ ...editing, currency: event.target.value })}
            >
              <option value="USD">USD</option>
            </select>
          </label>
          <label className="text-sm">
            {t("admin.premiumPlanInterval")}
            <select
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"
              value={editing.interval}
              onChange={(event) =>
                setEditing({ ...editing, interval: event.target.value as AdminPlan["interval"] })
              }
            >
              <option value="month">{t("admin.intervalMonth")}</option>
              <option value="year">{t("admin.intervalYear")}</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={editing.isActive}
              onCheckedChange={(checked) => setEditing({ ...editing, isActive: checked === true })}
            />
            {t("admin.premiumPlanActive")}
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? t("admin.loading") : t("admin.shopSave")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  category: "apparel" | "jewelry" | "music" | "digital";
  digital: boolean;
  price: string;
  mediaId: string | null;
  description: string;
  featured: boolean;
  stockQuantity: number | null;
  status: "draft" | "active" | "archived";
};

type AdminOrder = {
  id: string;
  paymentStatus: "pending" | "paid" | "refunded" | "cancelled";
  fulfillmentStatus: "unfulfilled" | "processing" | "shipped" | "completed";
  total: string;
  currency: string;
  placedAt: string;
  member: { displayName: string; username: string };
  hasPhysical: boolean;
  items: { name: string; unitPrice: string; quantity: number; digital: boolean }[];
};

const emptyAdminProduct = (): Omit<AdminProduct, "id"> => ({
  slug: "",
  name: "",
  category: "apparel",
  digital: false,
  price: "0.00",
  mediaId: null,
  description: "",
  featured: false,
  stockQuantity: 0,
  status: "draft",
});

function AdminShopPanel({
  t,
  lang,
  focusOrderId,
}: {
  t: (key: TranslationKey) => string;
  lang: string;
  focusOrderId: string;
}) {
  const refresh = useStore((store) => store.refresh);
  const confirm = useConfirmAction();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [product, setProduct] = useState<Omit<AdminProduct, "id"> & { id?: string }>(
    emptyAdminProduct(),
  );
  const [category, setCategory] = useState("all");
  const [productStatus, setProductStatus] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState(focusOrderId ? "paid" : "all");
  const [fulfillmentFilter, setFulfillmentFilter] = useState("all");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    const orderRequest = focusOrderId
      ? api
          .get<AdminOrder>(`/admin/orders/${encodeURIComponent(focusOrderId)}`)
          .then((order) => ({ data: [order] }))
      : api.getPage<AdminOrder>(
          `/admin/orders?per_page=100${paymentFilter === "all" ? "" : `&payment_status=${paymentFilter}`}${fulfillmentFilter === "all" ? "" : `&fulfillment_status=${fulfillmentFilter}`}`,
        );
    const [productPage, orderPage] = await Promise.all([
      api.getPage<AdminProduct>(
        `/admin/products?per_page=50${category === "all" ? "" : `&category=${category}`}${productStatus === "all" ? "" : `&status=${productStatus}`}`,
      ),
      orderRequest,
    ]);
    setProducts(productPage.data);
    setOrders(orderPage.data);
  }, [category, focusOrderId, fulfillmentFilter, paymentFilter, productStatus]);
  useEffect(() => {
    void load().catch((reason: unknown) => setError(apiErrorText(t, reason)));
  }, [load, t]);
  useEffect(() => {
    if (!focusOrderId || orders.length === 0) return undefined;
    const target = document.getElementById(`admin-order-${focusOrderId}`);
    if (target) return scrollToAndHighlight(target);
    return undefined;
  }, [focusOrderId, orders]);
  const submitProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!(await confirm())) return;
    setSaving(true);
    setError("");
    try {
      const file = (
        event.currentTarget.elements.namedItem("product-image") as HTMLInputElement | null
      )?.files?.[0];
      let mediaId = product.mediaId;
      if (file) {
        const form = new FormData();
        form.set("file", file);
        mediaId = (await api.form<{ id: string }>("/media", form)).id;
      }
      const { id, ...fields } = product;
      const payload = {
        ...fields,
        mediaId,
        stockQuantity: product.digital ? null : product.stockQuantity,
      };
      if (id) await api.patch(`/admin/products/${id}`, payload);
      else await api.post("/admin/products", payload);
      setProduct(emptyAdminProduct());
      await load();
    } catch (reason) {
      setError(apiErrorText(t, reason));
    } finally {
      setSaving(false);
    }
  };
  const progress = async (order: AdminOrder) => {
    const next: Partial<Record<AdminOrder["fulfillmentStatus"], AdminOrder["fulfillmentStatus"]>> =
      {
        unfulfilled: "processing",
        processing: order.hasPhysical ? "shipped" : "completed",
        shipped: "completed",
      };
    if (order.fulfillmentStatus === "unfulfilled" && !order.hasPhysical)
      next.unfulfilled = "completed";
    const status = next[order.fulfillmentStatus];
    if (!status) return;
    if (!(await confirm())) return;
    try {
      await api.patch(`/admin/orders/${order.id}/fulfillment`, { status });
      await Promise.all([load(), refresh()]);
    } catch (reason) {
      setError(apiErrorText(t, reason));
    }
  };
  const changeStatus = async (item: AdminProduct, status: AdminProduct["status"]) => {
    if (!(await confirm({ destructive: status === "archived" }))) return;
    try {
      await api.patch(`/admin/products/${item.id}/status`, { status });
      await load();
    } catch (reason) {
      setError(apiErrorText(t, reason));
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("admin.shopProducts")}</h2>
        <form
          className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
          onSubmit={(event) => void submitProduct(event)}
        >
          <label className="text-sm">
            {t("admin.shopName")}
            <Input
              required
              maxLength={160}
              value={product.name}
              onChange={(e) => setProduct({ ...product, name: e.target.value })}
            />
          </label>
          <label className="text-sm">
            {t("admin.shopSlug")}
            <Input
              required
              maxLength={60}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={product.slug}
              onChange={(e) => setProduct({ ...product, slug: e.target.value })}
            />
          </label>
          <label className="text-sm">
            {t("admin.shopCategory")}
            <select
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"
              value={product.category}
              onChange={(e) => {
                const value = e.target.value as AdminProduct["category"];
                setProduct({
                  ...product,
                  category: value,
                  digital: value === "digital",
                  stockQuantity: value === "digital" ? null : 0,
                });
              }}
            >
              <option value="apparel">{t("admin.shopApparel")}</option>
              <option value="jewelry">{t("admin.shopJewelry")}</option>
              <option value="music">{t("admin.shopMusic")}</option>
              <option value="digital">{t("admin.shopDigital")}</option>
            </select>
          </label>
          <label className="text-sm">
            {t("admin.shopPrice")}
            <Input
              required
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              value={product.price}
              onChange={(e) => setProduct({ ...product, price: e.target.value })}
            />
            <span className="text-xs text-muted-foreground">USD</span>
          </label>
          {!product.digital && (
            <label className="text-sm">
              {t("admin.shopStock")}
              <Input
                type="number"
                min="0"
                step="1"
                placeholder={t("admin.shopUnlimited")}
                value={product.stockQuantity ?? ""}
                onChange={(e) =>
                  setProduct({
                    ...product,
                    stockQuantity: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </label>
          )}
          <label className="text-sm">
            {t("admin.shopState")}
            <select
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"
              value={product.status}
              onChange={(e) =>
                setProduct({ ...product, status: e.target.value as AdminProduct["status"] })
              }
            >
              <option value="draft">{t("admin.shopDraft")}</option>
              <option value="active">{t("admin.shopActive")}</option>
              <option value="archived">{t("admin.shopArchived")}</option>
            </select>
          </label>
          <label className="text-sm sm:col-span-2">
            {t("admin.shopDescription")}
            <Textarea
              maxLength={10000}
              value={product.description}
              onChange={(e) => setProduct({ ...product, description: e.target.value })}
            />
          </label>
          <label className="text-sm">
            {t("admin.shopImage")}
            <Input name="product-image" type="file" accept="image/jpeg,image/webp" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={product.featured}
              onCheckedChange={(checked) => setProduct({ ...product, featured: checked === true })}
            />
            {t("admin.shopFeatured")}
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {product.id ? t("admin.shopSave") : t("admin.shopCreate")}
            </Button>
            {product.id && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setProduct(emptyAdminProduct())}
              >
                {t("admin.shopCancelEdit")}
              </Button>
            )}
          </div>
        </form>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={t("admin.shopCategory")}
            className="h-10 rounded-md border border-input bg-background px-3"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">{t("admin.shopAllCategories")}</option>
            <option value="apparel">{t("admin.shopApparel")}</option>
            <option value="jewelry">{t("admin.shopJewelry")}</option>
            <option value="music">{t("admin.shopMusic")}</option>
            <option value="digital">{t("admin.shopDigital")}</option>
          </select>
          <select
            aria-label={t("admin.shopState")}
            className="h-10 rounded-md border border-input bg-background px-3"
            value={productStatus}
            onChange={(e) => setProductStatus(e.target.value)}
          >
            <option value="all">{t("admin.shopAllStates")}</option>
            <option value="draft">{t("admin.shopDraft")}</option>
            <option value="active">{t("admin.shopActive")}</option>
            <option value="archived">{t("admin.shopArchived")}</option>
          </select>
        </div>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {products.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <strong>{item.name}</strong>
                <p className="text-sm text-muted-foreground">
                  {item.slug} · {item.category} · {item.price} USD ·{" "}
                  {t(
                    `admin.shop${item.status.replace(/^./, (letter) => letter.toUpperCase())}` as TranslationKey,
                  )}{" "}
                  ·{" "}
                  {item.stockQuantity === null
                    ? t("admin.shopUnlimited")
                    : `${item.stockQuantity} ${t("admin.shopStockUnits")}`}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setProduct({ ...item })}>
                  {t("admin.shopEdit")}
                </Button>
                {item.status !== "archived" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void changeStatus(item, "archived")}
                  >
                    {t("admin.shopArchive")}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void changeStatus(item, "draft")}
                  >
                    {t("admin.shopRestore")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("admin.shopOrders")}</h2>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={t("admin.shopPayment")}
            className="h-10 rounded-md border border-input bg-background px-3"
            value={paymentFilter}
            onChange={(event) => setPaymentFilter(event.target.value)}
          >
            <option value="all">{t("admin.shopAllPayments")}</option>
            <option value="pending">{t("admin.shopPayment_pending")}</option>
            <option value="paid">{t("admin.shopPayment_paid")}</option>
            <option value="refunded">{t("admin.shopPayment_refunded")}</option>
            <option value="cancelled">{t("admin.shopPayment_cancelled")}</option>
          </select>
          <select
            aria-label={t("admin.shopFulfillment")}
            className="h-10 rounded-md border border-input bg-background px-3"
            value={fulfillmentFilter}
            onChange={(event) => setFulfillmentFilter(event.target.value)}
          >
            <option value="all">{t("admin.shopAllFulfillment")}</option>
            <option value="unfulfilled">{t("admin.shopFulfillment_unfulfilled")}</option>
            <option value="processing">{t("admin.shopFulfillment_processing")}</option>
            <option value="shipped">{t("admin.shopFulfillment_shipped")}</option>
            <option value="completed">{t("admin.shopFulfillment_completed")}</option>
          </select>
        </div>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {orders.map((order) => (
            <li
              id={`admin-order-${order.id}`}
              key={order.id}
              className={`space-y-2 p-4 transition-colors ${focusOrderId === order.id ? "rounded-lg bg-primary/10 ring-2 ring-primary" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>{order.member.displayName}</strong>{" "}
                  <span className="text-sm text-muted-foreground">
                    @{order.member.username} · {fmtDateTime(order.placedAt, lang)} · {order.total}{" "}
                    {order.currency}
                  </span>
                  <p className="text-sm">
                    {t("admin.shopPayment")}:{" "}
                    {t(`admin.shopPayment_${order.paymentStatus}` as TranslationKey)} ·{" "}
                    {t("admin.shopFulfillment")}:{" "}
                    {t(`admin.shopFulfillment_${order.fulfillmentStatus}` as TranslationKey)}
                  </p>
                </div>
                {order.paymentStatus === "paid" && order.fulfillmentStatus !== "completed" && (
                  <Button size="sm" onClick={() => void progress(order)}>
                    {t("admin.shopNextStep")}
                  </Button>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {order.items.map((line) => `${line.name} × ${line.quantity}`).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function InvitationsPanel({
  t,
  lang,
}: {
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  lang: string;
}) {
  const confirm = useConfirmAction();
  const perPage = 10;
  const [page, setPage] = useState(1);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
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
    if (!(await confirm())) return;
    setCreating(true);
    try {
      const created = await api.post<Invitation>("/admin/invitations", {
        code: code.trim() || undefined,
        recipientEmail: recipientEmail.trim() || null,
        maxUses: recipientEmail.trim() ? 1 : maxUses ? Number(maxUses) : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      setCode("");
      setRecipientEmail("");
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
    if (
      !(await confirm({
        description: t("admin.confirmRevokeInvitation"),
        destructive: true,
      }))
    )
      return;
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

  const markInvitationSent = async (invitation: Invitation) => {
    if (!(await confirm({ description: t("admin.invitationConfirmSent") }))) return;
    setRevokingId(invitation.id);
    try {
      await api.post(`/admin/invitations/${invitation.id}/sent`);
      await loadInvitations();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setRevokingId(null);
    }
  };

  const prepareInvitationReminder = async (invitation: Invitation, link: string) => {
    try {
      await navigator.clipboard.writeText(t("admin.invitationReminderText", { link }));
      if (!(await confirm({ description: t("admin.invitationConfirmReminded") }))) return;
      setRevokingId(invitation.id);
      await api.post(`/admin/invitations/${invitation.id}/remind`);
      await loadInvitations();
      toast.success(t("admin.invitationReminderCopied"));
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
          <Label htmlFor="invitation-recipient-email">{t("admin.invitationRecipient")}</Label>
          <Input
            id="invitation-recipient-email"
            type="email"
            maxLength={190}
            value={recipientEmail}
            placeholder={t("admin.invitationRecipientPlaceholder")}
            onChange={(event) => setRecipientEmail(event.target.value)}
          />
        </div>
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
            disabled={Boolean(recipientEmail.trim())}
            placeholder={recipientEmail.trim() ? "1" : t("admin.invitationUnlimited")}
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
        <p className="text-xs text-muted-foreground sm:col-span-2">
          {t("admin.invitationManualEmail")}
        </p>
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
            const status =
              invitation.activatedMembers.length > 0
                ? "activated"
                : invitation.revokedAt
                  ? "revoked"
                  : expired
                    ? "expired"
                    : exhausted
                      ? "exhausted"
                      : invitation.sentAt
                        ? "sent"
                        : "pending";
            const inviteLink = `${window.location.origin}/join?code=${encodeURIComponent(invitation.code)}`;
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
                  {invitation.recipientEmail && (
                    <p className="text-xs text-muted-foreground">
                      {t("admin.invitationRecipient")}: {invitation.recipientEmail}
                    </p>
                  )}
                  {invitation.activatedMembers.map((member) => (
                    <p key={member.id} className="text-xs text-muted-foreground">
                      {t("admin.invitationActivated")}: {member.displayName} ·{" "}
                      {fmtDateTime(member.activatedAt, lang)}
                    </p>
                  ))}
                  {invitation.sentAt && (
                    <p className="text-xs text-muted-foreground">
                      {t("admin.invitationSentAt")}: {fmtDateTime(invitation.sentAt, lang)}
                    </p>
                  )}
                  {invitation.reminderCount > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {t("admin.invitationReminders", { n: invitation.reminderCount })}
                      {invitation.lastRemindedAt
                        ? ` · ${fmtDateTime(invitation.lastRemindedAt, lang)}`
                        : ""}
                    </p>
                  )}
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
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void navigator.clipboard
                        .writeText(inviteLink)
                        .then(() => toast.success(t("admin.invitationLinkCopied")))
                        .catch(() => toast.error(t("error.server")))
                    }
                  >
                    {t("admin.invitationCopyLink")}
                  </Button>
                  {!invitation.sentAt &&
                    invitation.recipientEmail &&
                    !invitation.revokedAt &&
                    !expired &&
                    !exhausted && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={revokingId === invitation.id}
                        onClick={() => void markInvitationSent(invitation)}
                      >
                        {t("admin.invitationMarkSent")}
                      </Button>
                    )}
                  {invitation.sentAt &&
                    invitation.activatedMembers.length === 0 &&
                    !invitation.revokedAt &&
                    !expired &&
                    !exhausted && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={revokingId === invitation.id}
                        onClick={() => void prepareInvitationReminder(invitation, inviteLink)}
                      >
                        {t("admin.invitationRemind")}
                      </Button>
                    )}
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

function AuditPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: string }) {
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

function AdminStatsPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: string }) {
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

  const revenue = new Intl.NumberFormat(languages[lang]?.locale ?? lang, {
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

type ModerationPost = Post & { status: string; authorName: string; authorUsername: string };
type ModerationComment = {
  id: string;
  text: string;
  createdAt: string;
  status: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  postId: string;
  postText: string;
  postCategory: string;
  postStatus: string;
};
type ModerationHistoryEntry = {
  action: "hide" | "restore" | "remove";
  actorName: string | null;
  reason: string;
  previousStatus: string | null;
  status: string | null;
  createdAt: string;
};

function ModerationPanel({
  t,
  lang,
  onChanged,
  focusId,
  focusKind,
  pendingOnly,
}: {
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  lang: string;
  onChanged: () => void;
  focusId: string;
  focusKind: string;
  pendingOnly: boolean;
}) {
  const confirm = useConfirmAction();
  const [kind, setKind] = useState<"posts" | "comments">(
    focusKind === "comment" ? "comments" : "posts",
  );
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [posts, setPosts] = useState<ModerationPost[]>([]);
  const [comments, setComments] = useState<ModerationComment[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<Record<string, ModerationHistoryEntry[]>>({});
  const [historyOpen, setHistoryOpen] = useState<Record<string, boolean>>({});
  const [historyLoading, setHistoryLoading] = useState<Record<string, boolean>>({});
  const [reload, setReload] = useState(0);
  const initialFilters = {
    status: pendingOnly ? "pending" : "all",
    category: "",
    q: "",
    author: "",
    post: "",
    from: "",
    to: "",
  };
  const [draft, setDraft] = useState(initialFilters);
  const [filters, setFilters] = useState(initialFilters);

  const load = useCallback(async () => {
    const query = new URLSearchParams({
      page: String(page),
      per_page: "10",
      status: filters.status,
    });
    if (focusId) query.set("id", focusId);
    if (filters.q.trim()) query.set("q", filters.q.trim());
    if (filters.from) query.set("from", filters.from);
    if (filters.to) query.set("to", filters.to);
    try {
      if (kind === "posts") {
        if (filters.category) query.set("category", filters.category);
        const result = await api.getPage<ModerationPost>(`/admin/moderation/posts?${query}`);
        setPosts(result.data);
        setTotalPages(Math.max(1, Number(result.meta?.["totalPages"] ?? 1)));
      } else {
        query.set("module", "wall");
        if (filters.author.trim()) query.set("author", filters.author.trim());
        if (filters.post.trim()) query.set("post", filters.post.trim());
        const result = await api.getPage<ModerationComment>(`/admin/moderation/comments?${query}`);
        setComments(result.data);
        setTotalPages(Math.max(1, Number(result.meta?.["totalPages"] ?? 1)));
      }
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  }, [filters, focusId, kind, page, t]);

  useEffect(() => {
    void load();
  }, [load, reload]);
  useEffect(() => {
    if (!focusId) return undefined;
    const target = document.getElementById(`admin-moderation-${focusId}`);
    if (target) return scrollToAndHighlight(target);
    return undefined;
  }, [comments, focusId, kind, posts]);

  const toggleHistory = async (entity: "posts" | "comments", id: string) => {
    const key = `${entity}:${id}`;
    if (historyOpen[key]) {
      setHistoryOpen((current) => ({ ...current, [key]: false }));
      return;
    }
    setHistoryOpen((current) => ({ ...current, [key]: true }));
    if (history[key]) return;
    setHistoryLoading((current) => ({ ...current, [key]: true }));
    try {
      const target = new URLSearchParams({
        type: entity === "posts" ? "post" : "comment",
        id,
        per_page: "50",
      });
      const result = await api.getPage<ModerationHistoryEntry>(
        `/admin/moderation/history?${target}`,
      );
      setHistory((current) => ({ ...current, [key]: result.data }));
    } catch (error) {
      toast.error(apiErrorText(t, error));
      setHistoryOpen((current) => ({ ...current, [key]: false }));
    } finally {
      setHistoryLoading((current) => ({ ...current, [key]: false }));
    }
  };

  const historyBlock = (entity: "posts" | "comments", id: string) => {
    const key = `${entity}:${id}`;
    if (!historyOpen[key]) return null;
    if (historyLoading[key])
      return <p className="text-sm text-muted-foreground">{t("admin.moderationHistoryLoading")}</p>;
    const entries = history[key] ?? [];
    if (entries.length === 0)
      return <p className="text-sm text-muted-foreground">{t("admin.moderationHistoryEmpty")}</p>;
    return (
      <ol className="space-y-2 rounded-lg bg-muted/40 p-3 text-xs">
        {entries.map((entry, index) => {
          const actionKey: Record<ModerationHistoryEntry["action"], TranslationKey> = {
            hide: "admin.moderationHide",
            restore: "admin.moderationRestore",
            remove: "admin.remove",
          };
          return (
            <li
              key={`${entry.createdAt}-${index}`}
              className="border-b border-border pb-2 last:border-0 last:pb-0"
            >
              <div className="flex flex-wrap justify-between gap-2 font-medium">
                <span>
                  {t(actionKey[entry.action])} · {statusLabel(entry.previousStatus ?? "")}
                  {entry.status ? ` → ${statusLabel(entry.status)}` : ""}
                </span>
                <span>{fmtDateTime(entry.createdAt, lang as "en" | "fr")}</span>
              </div>
              <p>{t("admin.moderationActor", { name: entry.actorName ?? "—" })}</p>
              <p className="text-muted-foreground">
                {entry.reason || t("admin.moderationReasonEmpty")}
              </p>
            </li>
          );
        })}
      </ol>
    );
  };

  const submitModeration = async (
    entity: "posts" | "comments",
    id: string,
    action: "hide" | "restore" | "remove",
  ) => {
    const reason = reasons[id]?.trim() ?? "";
    if (!reason) return;
    if (!(await confirm({ destructive: action === "remove" }))) return;
    try {
      await api.post(`/admin/${entity}/${id}/moderate`, { action, reason });
      toast.success(t("admin.saved"));
      setReasons((current) => ({ ...current, [id]: "" }));
      const historyKey = `${entity}:${id}`;
      setHistory((current) => {
        const next = { ...current };
        delete next[historyKey];
        return next;
      });
      setHistoryOpen((current) => ({ ...current, [historyKey]: false }));
      setReload((current) => current + 1);
      onChanged();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };

  const statusLabel = (status: string) => {
    const keys: Record<string, TranslationKey> = {
      pending: "admin.moderationPending",
      published: "admin.moderationPublished",
      hidden: "admin.moderationHidden",
      removed: "admin.moderationRemoved",
    };
    return keys[status] ? t(keys[status]) : status;
  };
  const actions = (entity: "posts" | "comments", id: string, status: string) => (
    <div className="flex flex-wrap gap-2">
      {status !== "hidden" && status !== "removed" && (
        <Button
          size="sm"
          variant="outline"
          disabled={!reasons[id]?.trim()}
          onClick={() => void submitModeration(entity, id, "hide")}
        >
          {t("admin.moderationHide")}
        </Button>
      )}
      {status !== "published" && (
        <Button
          size="sm"
          variant="outline"
          disabled={!reasons[id]?.trim()}
          onClick={() => void submitModeration(entity, id, "restore")}
        >
          {t("admin.moderationRestore")}
        </Button>
      )}
      {status !== "removed" && (
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive"
          disabled={!reasons[id]?.trim()}
          onClick={() => void submitModeration(entity, id, "remove")}
        >
          {t("admin.remove")}
        </Button>
      )}
    </div>
  );
  const reasonField = (id: string) => (
    <Label className="space-y-1">
      <span>{t("admin.moderationReason")}</span>
      <Textarea
        maxLength={1000}
        value={reasons[id] ?? ""}
        placeholder={t("admin.moderationReasonPlaceholder")}
        onChange={(event) => setReasons((current) => ({ ...current, [id]: event.target.value }))}
      />
    </Label>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={kind === "posts" ? "default" : "outline"}
          onClick={() => {
            setKind("posts");
            setPage(1);
          }}
        >
          {t("admin.moderationPosts")}
        </Button>
        <Button
          variant={kind === "comments" ? "default" : "outline"}
          onClick={() => {
            setKind("comments");
            setPage(1);
          }}
        >
          {t("admin.moderationComments")}
        </Button>
      </div>
      <form
        className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setFilters({ ...draft });
        }}
      >
        <Label className="space-y-1">
          <span>{t("admin.moderationStatus")}</span>
          <Select
            value={draft.status}
            onValueChange={(value) => setDraft((current) => ({ ...current, status: value }))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("admin.moderationAll")}</SelectItem>
              <SelectItem value="pending">{t("admin.moderationPending")}</SelectItem>
              <SelectItem value="published">{t("admin.moderationPublished")}</SelectItem>
              <SelectItem value="hidden">{t("admin.moderationHidden")}</SelectItem>
              <SelectItem value="removed">{t("admin.moderationRemoved")}</SelectItem>
            </SelectContent>
          </Select>
        </Label>
        {kind === "posts" ? (
          <Label className="space-y-1">
            <span>{t("admin.moderationCategory")}</span>
            <Select
              value={draft.category || "all"}
              onValueChange={(value) =>
                setDraft((current) => ({ ...current, category: value === "all" ? "" : value }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("admin.moderationAll")}</SelectItem>
                {(["discussion", "fanart", "live", "ai"] as const).map((category) => (
                  <SelectItem key={category} value={category}>
                    {t(`wall.filter.${category}` as TranslationKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Label>
        ) : (
          <>
            <Label className="space-y-1">
              <span>{t("admin.moderationAuthor")}</span>
              <Input
                value={draft.author}
                maxLength={100}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, author: event.target.value }))
                }
              />
            </Label>
            <Label className="space-y-1">
              <span>{t("admin.moderationPostContext")}</span>
              <Input
                value={draft.post}
                maxLength={32}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, post: event.target.value }))
                }
              />
            </Label>
          </>
        )}
        <Label className="space-y-1 sm:col-span-2">
          <span>{t("admin.moderationSearch")}</span>
          <Input
            value={draft.q}
            maxLength={100}
            onChange={(event) => setDraft((current) => ({ ...current, q: event.target.value }))}
          />
        </Label>
        <Label className="space-y-1">
          <span>{t("admin.moderationFrom")}</span>
          <Input
            type="date"
            value={draft.from}
            onChange={(event) => setDraft((current) => ({ ...current, from: event.target.value }))}
          />
        </Label>
        <Label className="space-y-1">
          <span>{t("admin.moderationTo")}</span>
          <Input
            type="date"
            value={draft.to}
            onChange={(event) => setDraft((current) => ({ ...current, to: event.target.value }))}
          />
        </Label>
        <div className="flex items-end">
          <Button type="submit">{t("admin.applyFilters")}</Button>
        </div>
      </form>
      {kind === "posts" ? (
        <ul className="space-y-3">
          {posts.map((post) => (
            <li
              id={`admin-moderation-${post.id}`}
              key={post.id}
              className={`space-y-3 rounded-xl border border-border bg-card p-4 ${focusId === post.id ? "ring-2 ring-primary" : ""}`}
            >
              <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {post.authorName} (@{post.authorUsername}) ·{" "}
                  {t(`wall.filter.${post.category}` as TranslationKey)}
                </span>
                <span>
                  {fmtDateTime(post.createdAt, lang as "en" | "fr")} · {statusLabel(post.status)}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void toggleHistory("posts", post.id)}
              >
                {t("admin.moderationHistory")}
              </Button>
              {historyBlock("posts", post.id)}
              <p className="whitespace-pre-wrap text-sm">{post.text}</p>
              {post.image && (
                <MediaPreview
                  src={post.mediaType === "video" ? (post.mediaUrl ?? post.image) : post.image}
                  type={post.mediaType ?? "image"}
                  alt={post.text.slice(0, 100)}
                  className="max-h-56 rounded-lg"
                />
              )}
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                {reasonField(post.id)}
                <div className="flex items-end">{actions("posts", post.id, post.status)}</div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li
              id={`admin-moderation-${comment.id}`}
              key={comment.id}
              className={`space-y-3 rounded-xl border border-border bg-card p-4 ${focusId === comment.id ? "ring-2 ring-primary" : ""}`}
            >
              <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {comment.authorName} (@{comment.authorUsername}) · {t("admin.moderationWall")}
                </span>
                <span>
                  {fmtDateTime(comment.createdAt, lang as "en" | "fr")} ·{" "}
                  {statusLabel(comment.status)}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void toggleHistory("comments", comment.id)}
              >
                {t("admin.moderationHistory")}
              </Button>
              {historyBlock("comments", comment.id)}
              <p className="whitespace-pre-wrap text-sm">{comment.text}</p>
              <div className="rounded-lg bg-muted/50 p-3 text-xs">
                <span className="font-medium">
                  {t("admin.moderationContext")} ·{" "}
                  {t(`wall.filter.${comment.postCategory}` as TranslationKey)} ·{" "}
                  {statusLabel(comment.postStatus)}
                </span>
                <p className="mt-1 line-clamp-3">{comment.postText}</p>
                <a
                  className="mt-2 inline-block text-primary underline"
                  href={`/wall#post-${comment.postId}`}
                >
                  {comment.postId}
                </a>
              </div>
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                {reasonField(comment.id)}
                <div className="flex items-end">
                  {actions("comments", comment.id, comment.status)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {(kind === "posts" ? posts.length : comments.length) === 0 && (
        <p className="rounded-xl border border-border p-6 text-center text-sm text-muted-foreground">
          {t("admin.moderationEmpty")}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="outline"
          disabled={page <= 1}
          onClick={() => setPage((current) => current - 1)}
        >
          {t("common.previous")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t("admin.moderationPage", { page, total: totalPages })}
        </span>
        <Button
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => setPage((current) => current + 1)}
        >
          {t("common.next")}
        </Button>
      </div>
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

function toLocalDateTimeInput(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
