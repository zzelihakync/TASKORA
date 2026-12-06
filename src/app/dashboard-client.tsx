"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTheme } from "./theme-provider";
import { LogoutButton } from "./logout-button";
import { createClient } from "@/lib/supabase/client";
import { logAuthFailure } from "@/lib/supabase/auth-errors";

type Priority = "low" | "medium" | "high" | "urgent";

type Task = {
  id: string;
  title: string;
  completed: boolean;
  priority: Priority;
  createdAt: string;
  updatedAt: string;
};

type TaskRecord = Omit<Task, "createdAt" | "updatedAt"> & {
  list_id: string;
  created_at: string;
  updated_at: string;
};
type TaskChanges = Partial<Pick<Task, "title" | "completed" | "priority">>;

const taskColumns = "id,list_id,title,completed,priority,created_at,updated_at";
const taskDateFormatter = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Istanbul",
});
const taskTimeFormatter = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Europe/Istanbul",
});
const priorityOrder: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function toTask(record: TaskRecord): Task {
  return {
    id: record.id,
    title: record.title,
    completed: record.completed,
    priority: record.priority,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function sortTasks(taskList: Task[]): Task[] {
  return [...taskList].sort((first, second) => {
    const priorityDifference = priorityOrder[first.priority] - priorityOrder[second.priority];
    if (priorityDifference !== 0) return priorityDifference;

    const createdAtDifference = Date.parse(second.createdAt) - Date.parse(first.createdAt);
    return createdAtDifference || second.id.localeCompare(first.id);
  });
}

function normalizeSearchText(value: string): string {
  return value.normalize("NFC").toLocaleLowerCase("tr-TR");
}

type Filter = "all" | "active" | "completed";
type PriorityFilter = "all" | Priority;

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "Tümü" },
  { id: "active", label: "Devam eden" },
  { id: "completed", label: "Tamamlanan" },
];

const priorities: { id: Priority; label: string }[] = [
  { id: "low", label: "Düşük" },
  { id: "medium", label: "Orta" },
  { id: "high", label: "Yüksek" },
  { id: "urgent", label: "Acil" },
];
const priorityFilters: { id: PriorityFilter; label: string }[] = [
  { id: "all", label: "Tümü" },
  { id: "urgent", label: "Acil" },
  { id: "high", label: "Yüksek" },
  { id: "medium", label: "Orta" },
  { id: "low", label: "Düşük" },
];

const priorityStyles: Record<Priority, string> = {
  low: "border-priority-low/25 bg-priority-low/10 text-priority-low",
  medium: "border-priority-medium/25 bg-priority-medium/10 text-priority-medium",
  high: "border-priority-high/25 bg-priority-high/10 text-priority-high",
  urgent: "border-priority-urgent/25 bg-priority-urgent/10 text-priority-urgent",
};

export default function Home({ initialFirstName }: { initialFirstName: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [listId, setListId] = useState<string | null>(null);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [taskLoadError, setTaskLoadError] = useState("");
  const [taskActionError, setTaskActionError] = useState("");
  const [addingTask, setAddingTask] = useState(false);
  const [busyTaskIds, setBusyTaskIds] = useState<Set<string>>(() => new Set());
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [newTask, setNewTask] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [filter, setFilter] = useState<Filter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPriority, setEditPriority] = useState<Priority>("medium");
  const [firstName, setFirstName] = useState(initialFirstName);
  const sessionVersion = useRef(0);
  const { toggleTheme } = useTheme();

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let currentUserId: string | null = null;
    let requestVersion = 0;
    let loadTimer: ReturnType<typeof setTimeout> | null = null;

    async function loadTasks(expectedUserId: string) {
      const version = ++requestVersion;
      setTasksLoading(true);
      setTaskLoadError("");
      setTaskActionError("");

      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (!active || version !== requestVersion) return;
        if (userError || !user || user.id !== expectedUserId) {
          if (userError) logAuthFailure("Oturum doğrulama", userError);
          setTasks([]);
          setListId(null);
          setTaskLoadError("Oturumun doğrulanamadı. Lütfen yeniden giriş yap.");
          return;
        }

        const { data: personalList, error: listError } = await supabase
          .from("task_lists")
          .select("id")
          .eq("owner_id", user.id)
          .eq("is_personal", true)
          .maybeSingle();
        if (!active || version !== requestVersion) return;
        if (listError) throw listError;
        if (!personalList) {
          setTasks([]);
          setListId(null);
          setTaskLoadError("Kişisel listen bulunamadı. Lütfen biraz sonra yeniden dene.");
          return;
        }

        const { data: records, error: tasksError } = await supabase
          .from("tasks")
          .select(taskColumns)
          .eq("list_id", personalList.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .returns<TaskRecord[]>();
        if (!active || version !== requestVersion) return;
        if (tasksError) throw tasksError;

        setListId(personalList.id);
        setTasks(sortTasks((records ?? []).map(toTask)));
      } catch (error) {
        if (!active || version !== requestVersion) return;
        logAuthFailure("Görevleri yükleme", error);
        setTasks([]);
        setListId(null);
        setTaskLoadError("Görevlerini şu anda yükleyemiyoruz. Bağlantını kontrol edip tekrar dene.");
      } finally {
        if (active && version === requestVersion) setTasksLoading(false);
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        if (currentUserId !== null) sessionVersion.current += 1;
        requestVersion += 1;
        currentUserId = null;
        if (loadTimer) clearTimeout(loadTimer);
        loadTimer = null;
        setTasks([]);
        setListId(null);
        setTasksLoading(false);
        setTaskLoadError("");
        setTaskActionError("");
        setAddingTask(false);
        setBusyTaskIds(new Set());
        setNewTask("");
        setNewPriority("medium");
        setEditingId(null);
        setEditTitle("");
        setEditPriority("medium");
        setFirstName("");
      } else {
        const name = session.user.user_metadata?.first_name;
        setFirstName(typeof name === "string" ? name.trim() : "");

        if (currentUserId !== session.user.id) {
          sessionVersion.current += 1;
          currentUserId = session.user.id;
          if (loadTimer) clearTimeout(loadTimer);
          setTasks([]);
          setListId(null);
          setTasksLoading(true);
          setLoadTimer(session.user.id);
        }
      }
    });

    function setLoadTimer(userId: string) {
      loadTimer = setTimeout(() => {
        loadTimer = null;
        if (active && currentUserId === userId) void loadTasks(userId);
      }, 0);
    }

    return () => {
      active = false;
      requestVersion += 1;
      if (loadTimer) clearTimeout(loadTimer);
      subscription.unsubscribe();
    };
  }, [loadAttempt]);

  const visibleTasks = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());

    return tasks.filter((task) => {
      const matchesStatus = filter === "active"
        ? !task.completed
        : filter === "completed"
          ? task.completed
          : true;
      const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;
      const matchesSearch = !normalizedQuery || normalizeSearchText(task.title).includes(normalizedQuery);

      return matchesStatus && matchesPriority && matchesSearch;
    });
  }, [filter, priorityFilter, searchQuery, tasks]);
  const hasSearchQuery = searchQuery.trim().length > 0;

  const completedCount = tasks.filter((task) => task.completed).length;
  const progress = tasks.length ? (completedCount / tasks.length) * 100 : 0;
  const allTasksComplete = tasks.length > 0 && completedCount === tasks.length;

  function setTaskBusy(taskId: string, busy: boolean) {
    setBusyTaskIds((current) => {
      const next = new Set(current);
      if (busy) next.add(taskId);
      else next.delete(taskId);
      return next;
    });
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTask.trim();
    if (!title) return;
    if (!listId) {
      setTaskActionError("Kişisel listen hazır değil. Görev eklemeden önce görevlerini yeniden yükle.");
      return;
    }

    const operationVersion = sessionVersion.current;
    setAddingTask(true);
    setTaskActionError("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tasks")
        .insert({ list_id: listId, title, completed: false, priority: newPriority })
        .select(taskColumns)
        .single();
      if (error) throw error;
      if (!data) throw new Error("Görev kaydı yanıtı boş döndü.");
      if (operationVersion !== sessionVersion.current) return;

      setTasks((current) => sortTasks([...current, toTask(data as unknown as TaskRecord)]));
      setNewTask("");
      setNewPriority("medium");
      setFilter("all");
    } catch (error) {
      logAuthFailure("Görev ekleme", error);
      if (operationVersion === sessionVersion.current) setTaskActionError("Görev eklenemedi. Lütfen tekrar dene.");
    } finally {
      if (operationVersion === sessionVersion.current) setAddingTask(false);
    }
  }

  async function updateTask(taskId: string, changes: TaskChanges): Promise<boolean> {
    if (!listId) {
      setTaskActionError("Kişisel listen hazır değil. Görevlerini yeniden yükleyip tekrar dene.");
      return false;
    }

    const operationVersion = sessionVersion.current;
    setTaskBusy(taskId, true);
    setTaskActionError("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tasks")
        .update(changes)
        .eq("id", taskId)
        .eq("list_id", listId)
        .select(taskColumns)
        .single();
      if (error) throw error;
      if (!data) throw new Error("Görev güncelleme yanıtı boş döndü.");
      if (operationVersion !== sessionVersion.current) return false;

      const updatedTask = toTask(data as unknown as TaskRecord);
      setTasks((current) => sortTasks(current.map((task) => task.id === taskId ? updatedTask : task)));
      return true;
    } catch (error) {
      logAuthFailure("Görev güncelleme", error);
      if (operationVersion === sessionVersion.current) setTaskActionError("Görev güncellenemedi. Lütfen tekrar dene.");
      return false;
    } finally {
      if (operationVersion === sessionVersion.current) setTaskBusy(taskId, false);
    }
  }

  async function deleteTask(taskId: string) {
    if (!listId) {
      setTaskActionError("Kişisel listen hazır değil. Görevlerini yeniden yükleyip tekrar dene.");
      return;
    }

    const operationVersion = sessionVersion.current;
    setTaskBusy(taskId, true);
    setTaskActionError("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tasks")
        .delete()
        .eq("id", taskId)
        .eq("list_id", listId)
        .select("id")
        .single();
      if (error) throw error;
      if (!data) throw new Error("Silinen görev doğrulanamadı.");
      if (operationVersion !== sessionVersion.current) return;
      setTasks((current) => current.filter((task) => task.id !== taskId));
    } catch (error) {
      logAuthFailure("Görev silme", error);
      if (operationVersion === sessionVersion.current) setTaskActionError("Görev silinemedi. Lütfen tekrar dene.");
    } finally {
      if (operationVersion === sessionVersion.current) setTaskBusy(taskId, false);
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = editTitle.trim();
    if (!title || editingId === null) return;
    const updated = await updateTask(editingId, { title, priority: editPriority });
    if (!updated) return;
    setEditingId(null);
    setEditTitle("");
    setEditPriority("medium");
  }

  function handleEditKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setEditingId(null);
      setEditTitle("");
      setEditPriority("medium");
    }
  }

  return (
    <main className="app-page min-h-screen bg-background text-main">
      <div className="app-shell mx-auto flex min-h-screen max-w-[1440px]">
        <aside className="theme-transition hidden w-[250px] shrink-0 flex-col border-r border-border bg-surface px-6 py-8 md:flex">
          <a href="#main-content" className="flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <span className="grid size-10 place-items-center rounded-[14px] bg-primary text-white shadow-sm shadow-primary/20">
              <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
                <path d="M6.5 6.5h5M6.5 11.5h3M6.5 16.5h2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="m12.2 15.2 2.1 2.1 4.2-4.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-[16px] font-bold tracking-[0.09em]">TASKORA</span>
          </a>

          <nav aria-label="Ana gezinme" className="mt-12">
            <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.16em] text-secondary">ÇALIŞMA ALANIM</p>
            <button type="button" onClick={() => setFilter("all")} aria-current="page" className="theme-transition flex w-full items-center gap-3 rounded-control bg-secondary-surface px-3 py-3 text-left text-sm font-semibold text-interactive hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
                <path d="M7 4.75h10A2.25 2.25 0 0 1 19.25 7v13H4.75V7A2.25 2.25 0 0 1 7 4.75Z" stroke="currentColor" strokeWidth="1.7" />
                <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
              <span className="flex-1">Kişisel listem</span>
              <span className="text-xs tabular-nums text-interactive">{tasks.length}</span>
            </button>
          </nav>

          <div className="taskora-card mt-auto rounded-card border border-border bg-secondary-surface p-4">
            <div className="mb-3 grid size-8 place-items-center rounded-full bg-surface text-interactive shadow-sm">
              <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
                <path d="M12 3.75v2.5m0 11.5v2.5m8.25-8.25h-2.5m-11.5 0h-2.5m14.084-5.834-1.768 1.768M7.934 16.066l-1.768 1.768m11.668 0-1.768-1.768M7.934 7.934 6.166 6.166" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                <circle cx="12" cy="12" r="3.25" stroke="currentColor" strokeWidth="1.7" />
              </svg>
            </div>
            <p className="text-sm font-semibold">Küçük adımlar yeter.</p>
            <p className="mt-1 text-xs leading-5 text-secondary">Aklındaki işleri yaz, sırayla ilerle.</p>
          </div>
        </aside>

        <section id="main-content" className="theme-transition min-w-0 flex-1 px-page pb-10 pt-6 sm:pt-9">
          <header className="mx-auto flex w-full max-w-[860px] items-center justify-between">
            <a href="#main-content" className="flex items-center gap-2.5 md:hidden">
              <span className="grid size-9 place-items-center rounded-xl bg-primary text-white">
                <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
                  <path d="M6.5 6.5h5M6.5 11.5h3M6.5 16.5h2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="m12.2 15.2 2.1 2.1 4.2-4.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="text-sm font-bold tracking-[0.08em]">TASKORA</span>
            </a>
            <div className="flex items-center gap-2">
              <div className="theme-transition glass-surface flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-xs font-medium text-secondary shadow-soft">
                <span className="size-2 rounded-full bg-primary" />
                <span className="hidden sm:inline">Kişisel alan</span>
                <span className="sm:hidden">Kişisel</span>
              </div>
              <button type="button" onClick={toggleTheme} aria-label="Temayı değiştir" title="Açık ve koyu tema arasında geçiş yap" className="theme-transition grid size-11 place-items-center rounded-control border border-border bg-surface text-secondary shadow-soft hover:text-interactive active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <svg viewBox="0 0 24 24" fill="none" className="theme-icon-sun size-[18px]" aria-hidden="true">
                  <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M12 2.75v2m0 14.5v2m9.25-9.25h-2m-14.5 0h-2m15.786-6.536-1.414 1.414M6.878 17.122l-1.414 1.414m13.072 0-1.414-1.414M6.878 6.878 5.464 5.464" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
                <svg viewBox="0 0 24 24" fill="none" className="theme-icon-moon hidden size-[18px]" aria-hidden="true">
                  <path d="M19.5 15.2A8 8 0 0 1 8.8 4.5 8.5 8.5 0 1 0 19.5 15.2Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <Link href="/profile" aria-label="Profil ve hesap ayarları" title="Profil ve hesap ayarları" className="theme-transition grid size-11 place-items-center rounded-control border border-border bg-surface text-secondary shadow-soft hover:text-interactive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <svg viewBox="0 0 24 24" fill="none" className="size-[19px]" aria-hidden="true">
                  <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M5.5 19.25c.65-3.1 3.05-4.75 6.5-4.75s5.85 1.65 6.5 4.75" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </Link>
              <LogoutButton />
            </div>
          </header>

          <nav aria-label="Mobil gezinme" className="mx-auto mt-4 w-full max-w-[860px] md:hidden">
            <button type="button" onClick={() => setFilter("all")} aria-current="page" className="theme-transition glass-surface flex min-h-12 w-full items-center gap-3 rounded-control border border-border bg-surface px-4 text-sm font-semibold text-interactive shadow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
                <path d="M7 4.75h10A2.25 2.25 0 0 1 19.25 7v13H4.75V7A2.25 2.25 0 0 1 7 4.75Z" stroke="currentColor" strokeWidth="1.7" />
                <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
              <span className="flex-1 text-left">Kişisel listem</span>
              <span className="tabular-nums">{tasks.length}</span>
            </button>
          </nav>

          <div className="app-content-enter dashboard-stagger mx-auto mt-10 w-full max-w-[740px] sm:mt-[76px]">
            <div className="mb-8">
              <p className="mb-3 text-eyebrow font-bold tracking-[0.18em] text-interactive">BUGÜN</p>
              <h1 className="max-w-[600px] text-display font-semibold tracking-[-0.04em] text-main">
                {firstName ? `Merhaba, ${firstName}.` : "Bugün neyi tamamlamak istersin?"}
              </h1>
              <p className="mt-3 text-[15px] leading-6 text-secondary">Aklındaki işleri ekle, kendi hızında ilerle.</p>
            </div>

            <section aria-label="Günlük ilerleme" className={`taskora-card theme-transition mb-5 rounded-card border border-border bg-surface px-5 py-5 shadow-soft sm:px-6 ${allTasksComplete ? "all-tasks-complete" : ""}`}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-main">Günün ilerlemesi</p>
                  <p role="status" aria-live="polite" className="mt-1 text-xs text-secondary">
                    {tasks.length === 0 ? "İlk görevini ekleyerek başlayabilirsin." : allTasksComplete ? "Hepsi tamamlandı. Güzel iş çıkardın!" : `${completedCount} / ${tasks.length} görev tamamlandı`}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-secondary-surface px-2.5 py-1.5 text-xs font-semibold tabular-nums text-interactive">
                  {tasks.length === 0 ? "0 görev" : `%${Math.round(progress)}`}
                </span>
              </div>
              <div
                className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary-surface"
                role="progressbar"
                aria-label="Tamamlanan görev oranı"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
              >
                <div className="progress-fill h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
              </div>
            </section>

            {taskActionError && <p role="alert" className="mb-4 rounded-control border border-danger/20 bg-danger-surface px-4 py-3 text-sm text-danger">{taskActionError}</p>}

            <form onSubmit={addTask} className="taskora-card theme-transition mb-7 rounded-card border border-border bg-surface p-3 shadow-soft focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10">
              <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-control bg-secondary-surface text-interactive" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" className="size-5">
                    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </span>
                <label htmlFor="new-task" className="sr-only">Yeni görev</label>
                <input
                  id="new-task"
                  value={newTask}
                  onChange={(event) => setNewTask(event.target.value)}
                  placeholder="Yeni bir görev yaz..."
                  className="min-h-11 min-w-0 flex-1 bg-transparent py-2 text-sm text-main outline-none placeholder:text-secondary"
                />
                <button type="submit" disabled={addingTask || !newTask.trim()} className="min-h-11 shrink-0 rounded-control bg-primary px-4 text-xs font-semibold text-on-primary transition hover:-translate-y-0.5 hover:bg-primary-dark active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 sm:px-5">
                  {addingTask ? "Ekleniyor…" : "Ekle"}
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-border/70 pl-[52px] pt-2">
                <label htmlFor="new-priority" className="text-xs font-medium text-secondary">Öncelik</label>
                <select id="new-priority" value={newPriority} onChange={(event) => setNewPriority(event.target.value as Priority)} className="min-h-11 rounded-control border border-border bg-secondary-surface px-3 text-xs font-medium text-main outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15">
                  {priorities.map((priority) => <option key={priority.id} value={priority.id}>{priority.label}</option>)}
                </select>
              </div>
            </form>

            <h2 className="mb-2 text-sm font-semibold text-main">Görevlerin</h2>

            <div className="mb-4 flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center">
              <label htmlFor="task-search" className="sr-only">Görevlerde ara</label>
              <div className="theme-transition flex min-h-12 w-full min-w-0 items-center gap-3 rounded-control border border-border bg-surface px-4 shadow-soft focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10 lg:flex-1">
                <svg viewBox="0 0 24 24" fill="none" className="size-[18px] shrink-0 text-secondary" aria-hidden="true">
                  <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.7" />
                  <path d="m15.5 15.5 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
                <input
                  id="task-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Görevlerde ara..."
                  className="min-h-12 min-w-0 flex-1 bg-transparent text-sm text-main outline-none placeholder:text-secondary"
                />
              </div>

              <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row lg:w-auto lg:shrink-0">
                <div className="theme-transition flex w-full min-w-0 items-center gap-1 overflow-x-auto rounded-control bg-secondary-surface p-1 sm:w-auto sm:flex-1 lg:flex-none" role="group" aria-label="Görev filtresi">
                  {filters.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFilter(item.id)}
                      aria-pressed={filter === item.id}
                      className={`min-h-11 flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition active:scale-[0.98] sm:flex-none ${filter === item.id ? "bg-surface text-interactive shadow-sm" : "text-secondary hover:bg-surface/60 hover:text-main"}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <label htmlFor="priority-filter" className="sr-only">Öncelik filtresi</label>
                <select
                  id="priority-filter"
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value as PriorityFilter)}
                  className="min-h-11 w-full min-w-0 rounded-control border border-border bg-surface px-3 text-xs font-medium text-main outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 sm:w-[150px] lg:w-[138px]"
                >
                  {priorityFilters.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </div>
            </div>

            <section aria-label="Görev listesi" className="taskora-card theme-transition overflow-hidden rounded-card border border-border bg-surface shadow-soft">
              {tasksLoading ? (
                <div role="status" className="flex min-h-[220px] items-center justify-center gap-3 px-6 py-10 text-sm text-secondary">
                  <span className="size-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" aria-hidden="true" />
                  Görevlerin yükleniyor…
                </div>
              ) : taskLoadError ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center px-6 py-10 text-center">
                  <p role="alert" className="max-w-sm text-sm leading-6 text-danger">{taskLoadError}</p>
                  <button type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)} className="mt-4 min-h-11 rounded-control border border-border bg-secondary-surface px-4 text-sm font-semibold text-interactive transition hover:bg-primary/10">Yeniden dene</button>
                </div>
              ) : visibleTasks.length === 0 ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center px-6 py-10 text-center">
                  <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-secondary-surface text-interactive">
                    <svg viewBox="0 0 24 24" fill="none" className="size-6" aria-hidden="true">
                      <path d="M7 4.75h10A2.25 2.25 0 0 1 19.25 7v13H4.75V7A2.25 2.25 0 0 1 7 4.75Z" stroke="currentColor" strokeWidth="1.6" />
                      <path d="M8.5 9h7M8.5 12.5h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </span>
                  <p className="text-sm font-semibold text-main">
                    {hasSearchQuery ? "Görev bulunamadı." : tasks.length === 0 ? "Listen şimdilik boş" : "Bu filtrede görev yok"}
                  </p>
                  <p className="mt-1 max-w-[270px] text-xs leading-5 text-secondary">
                    {hasSearchQuery ? "Farklı bir arama deneyebilir veya aramayı temizleyebilirsin." : tasks.length === 0 ? "Yukarıya ilk görevini eklediğinde burada görünecek." : "Başka bir filtre seçebilir veya yeni görev ekleyebilirsin."}
                  </p>
                </div>
              ) : (
                <ul className="task-list divide-y divide-border">
                  {visibleTasks.map((task) => (
                    <li key={task.id} className="task-list-item group flex min-h-[72px] items-center gap-3 px-4 py-3.5 transition-colors hover:bg-secondary-surface/40 sm:gap-4 sm:px-5">
                      <button
                        type="button"
                        onClick={() => void updateTask(task.id, { completed: !task.completed })}
                        disabled={busyTaskIds.has(task.id)}
                        aria-label={task.completed ? `Tamamlanmadı olarak işaretle: ${task.title}` : `Tamamlandı olarak işaretle: ${task.title}`}
                        className={`task-checkbox grid size-11 shrink-0 place-items-center rounded-full transition hover:bg-secondary-surface active:scale-95 ${task.completed ? "is-complete" : ""}`}
                      >
                        <span className={`checkbox-visual grid size-[22px] place-items-center rounded-full border ${task.completed ? "border-primary bg-primary text-white" : "border-border bg-surface text-transparent group-hover:border-primary"}`}>
                          <svg viewBox="0 0 16 16" fill="none" className="size-3" aria-hidden="true">
                            <path d="m3.5 8 3 3 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </button>

                      {editingId === task.id ? (
                        <form onSubmit={saveEdit} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                          <label htmlFor={`edit-${task.id}`} className="sr-only">Düzenlenen görev</label>
                          <input
                            id={`edit-${task.id}`}
                            value={editTitle}
                            onChange={(event) => setEditTitle(event.target.value)}
                            onKeyDown={handleEditKey}
                            aria-label="Görev başlığını düzenle"
                            className="min-h-11 min-w-[140px] flex-1 rounded-control border border-primary/30 bg-surface px-3 py-2 text-sm text-main outline-none focus:ring-2 focus:ring-primary/20"
                          />
                          <label htmlFor={`edit-priority-${task.id}`} className="sr-only">Görev önceliği</label>
                          <select id={`edit-priority-${task.id}`} value={editPriority} onChange={(event) => setEditPriority(event.target.value as Priority)} className="min-h-11 rounded-control border border-border bg-secondary-surface px-2 text-xs text-main outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">
                            {priorities.map((priority) => <option key={priority.id} value={priority.id}>{priority.label}</option>)}
                          </select>
                          <button type="submit" disabled={!editTitle.trim() || busyTaskIds.has(task.id)} className="min-h-11 rounded-control bg-primary px-3 text-xs font-semibold text-on-primary transition hover:bg-primary-dark disabled:opacity-50">{busyTaskIds.has(task.id) ? "Kaydediliyor…" : "Kaydet"}</button>
                          <button type="button" onClick={() => { setEditingId(null); setEditTitle(""); setEditPriority("medium"); }} className="min-h-11 rounded-control px-2 text-xs font-medium text-secondary transition hover:bg-secondary-surface">İptal</button>
                        </form>
                      ) : (
                        <>
                          <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                              <span className={`min-w-0 break-words text-sm ${task.completed ? "text-secondary line-through" : "text-main"}`}>
                                {task.title}
                              </span>
                              <span className={`w-fit shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priorityStyles[task.priority]}`}>
                                {priorities.find((priority) => priority.id === task.priority)?.label}
                              </span>
                            </div>
                            <time dateTime={task.updatedAt} className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] leading-4 text-secondary sm:text-xs">
                              <span className="inline-flex items-center gap-1">
                                <svg viewBox="0 0 16 16" fill="none" className="size-3 shrink-0" aria-hidden="true">
                                  <rect x="2.25" y="3.5" width="11.5" height="10.25" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
                                  <path d="M5 2.25v2.5M11 2.25v2.5M2.5 6.5h11" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                                </svg>
                                {taskDateFormatter.format(new Date(task.updatedAt))}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <svg viewBox="0 0 16 16" fill="none" className="size-3 shrink-0" aria-hidden="true">
                                  <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.2" />
                                  <path d="M8 4.75V8l2.25 1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                {taskTimeFormatter.format(new Date(task.updatedAt))}
                              </span>
                            </time>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => { setEditingId(task.id); setEditTitle(task.title); setEditPriority(task.priority); }}
                              disabled={busyTaskIds.has(task.id)}
                              aria-label={`Düzenle: ${task.title}`}
                              className="grid size-11 place-items-center rounded-control text-secondary transition hover:bg-secondary-surface hover:text-interactive active:scale-95"
                            >
                              <svg viewBox="0 0 20 20" fill="none" className="size-[17px]" aria-hidden="true">
                                <path d="m12.7 4.3 3 3M4 16l3.1-.6L16 6.5a2.12 2.12 0 0 0-3-3l-8.9 8.9L4 16Z" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteTask(task.id)}
                              disabled={busyTaskIds.has(task.id)}
                              aria-label={`Sil: ${task.title}`}
                              className="grid size-11 place-items-center rounded-control text-secondary transition hover:bg-danger-surface hover:text-danger active:scale-95"
                            >
                              <svg viewBox="0 0 20 20" fill="none" className="size-[17px]" aria-hidden="true">
                                <path d="M4.5 6h11m-9.8 0 .7 10h7.2l.7-10M8 6V4.5h4V6m-3 3v4m2-4v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <p className="mt-5 text-center text-[11px] text-secondary">Bir seferde tek işe odaklanmak yeter.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
