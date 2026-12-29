"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { logAuthFailure } from "@/lib/supabase/auth-errors";
import { DashboardFrame } from "./dashboard-frame";

type Priority = "low" | "medium" | "high" | "urgent";
type Area = "personal" | "workspace";

type Task = {
  id: string;
  title: string;
  description: string | null;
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
type TaskChanges = Partial<Pick<Task, "title" | "description" | "completed" | "priority">>;

const taskColumns = "id,list_id,title,description,completed,priority,created_at,updated_at";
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
    description: record.description,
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

function descriptionLength(value: string): number {
  return Array.from(value).length;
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

export default function Home({
  initialFirstName,
  initialLastName,
  initialArea,
}: {
  initialFirstName: string;
  initialLastName: string;
  initialArea: Area;
}) {
  const router = useRouter();
  const [area, setArea] = useState<Area>(initialArea);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [listId, setListId] = useState<string | null>(null);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [taskLoadError, setTaskLoadError] = useState("");
  const [taskActionError, setTaskActionError] = useState("");
  const [addingTask, setAddingTask] = useState(false);
  const [busyTaskIds, setBusyTaskIds] = useState<Set<string>>(() => new Set());
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [newTask, setNewTask] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [filter, setFilter] = useState<Filter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState<Priority>("medium");
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const sessionVersion = useRef(0);
  const areaVersion = useRef(0);
  const activeListId = useRef<string | null>(null);
  const activeArea = useRef(initialArea);

  function setActiveListId(nextListId: string | null) {
    activeListId.current = nextListId;
    setListId(nextListId);
  }

  function isCurrentOperation(operationSessionVersion: number, operationAreaVersion: number, operationListId: string) {
    return operationSessionVersion === sessionVersion.current
      && operationAreaVersion === areaVersion.current
      && operationListId === activeListId.current;
  }

  const transitionArea = useCallback((nextArea: Area, updateUrl: boolean) => {
    if (nextArea === activeArea.current) return;
    activeArea.current = nextArea;
    areaVersion.current += 1;
    setArea(nextArea);
    setTasks([]);
    setActiveListId(null);
    setTasksLoading(true);
    setTaskLoadError("");
    setTaskActionError("");
    setAddingTask(false);
    setBusyTaskIds(new Set());
    setEditingId(null);
    setFilter("all");
    setPriorityFilter("all");
    setSearchQuery("");

    if (updateUrl) {
      router.push(nextArea === "workspace" ? "/?area=workspace" : "/");
    }
  }, [router]);

  useEffect(() => {
    transitionArea(initialArea, false);
  }, [initialArea, transitionArea]);

  useEffect(() => {
    function handlePopState() {
      const nextArea = new URLSearchParams(window.location.search).get("area") === "workspace"
        ? "workspace"
        : "personal";
      transitionArea(nextArea, false);
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [transitionArea]);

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
          setActiveListId(null);
          setTaskLoadError("Oturumun doğrulanamadı. Lütfen yeniden giriş yap.");
          return;
        }

        let listQuery = supabase
          .from("task_lists")
          .select("id")
          .eq("owner_id", user.id)
          .eq("is_personal", area === "personal");
        if (area === "workspace") listQuery = listQuery.eq("name", "Çalışma Alanı");
        const { data: selectedList, error: listError } = await listQuery.maybeSingle();
        if (!active || version !== requestVersion) return;
        if (listError) throw listError;
        if (!selectedList) {
          setTasks([]);
          setActiveListId(null);
          setTaskLoadError(`${area === "personal" ? "Kişisel listen" : "Çalışma Alanı listen"} bulunamadı. Lütfen biraz sonra yeniden dene.`);
          return;
        }

        const { data: records, error: tasksError } = await supabase
          .from("tasks")
          .select(taskColumns)
          .eq("list_id", selectedList.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .returns<TaskRecord[]>();
        if (!active || version !== requestVersion) return;
        if (tasksError) throw tasksError;

        setActiveListId(selectedList.id);
        setTasks(sortTasks((records ?? []).map(toTask)));
      } catch (error) {
        if (!active || version !== requestVersion) return;
        logAuthFailure("Görevleri yükleme", error);
        setTasks([]);
        setActiveListId(null);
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
        setActiveListId(null);
        setTasksLoading(false);
        setTaskLoadError("");
        setTaskActionError("");
        setAddingTask(false);
        setBusyTaskIds(new Set());
        setNewTask("");
        setNewDescription("");
        setNewPriority("medium");
        setEditingId(null);
        setEditTitle("");
        setEditDescription("");
        setEditPriority("medium");
        setFirstName("");
        setLastName("");
      } else {
        const name = session.user.user_metadata?.first_name;
        setFirstName(typeof name === "string" ? name.trim() : "");
        const surname = session.user.user_metadata?.last_name;
        setLastName(typeof surname === "string" ? surname.trim() : "");

        if (currentUserId !== session.user.id) {
          sessionVersion.current += 1;
          currentUserId = session.user.id;
          if (loadTimer) clearTimeout(loadTimer);
          setTasks([]);
          setActiveListId(null);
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
  }, [area, loadAttempt]);

  function selectArea(nextArea: Area) {
    transitionArea(nextArea, true);
  }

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
    if (descriptionLength(newDescription) > 1000) {
      setTaskActionError("Açıklama en fazla 1000 karakter olabilir.");
      return;
    }
    if (!listId) {
      setTaskActionError(`${area === "personal" ? "Kişisel listen" : "Çalışma Alanı listen"} hazır değil. Görev eklemeden önce görevlerini yeniden yükle.`);
      return;
    }

    const operationSessionVersion = sessionVersion.current;
    const operationAreaVersion = areaVersion.current;
    const operationListId = listId;
    setAddingTask(true);
    setTaskActionError("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tasks")
        .insert({ list_id: operationListId, title, description: newDescription.trim() ? newDescription : null, completed: false, priority: newPriority })
        .select(taskColumns)
        .single();
      if (error) throw error;
      if (!data) throw new Error("Görev kaydı yanıtı boş döndü.");
      if (!isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) return;

      setTasks((current) => sortTasks([...current, toTask(data as unknown as TaskRecord)]));
      setNewTask("");
      setNewDescription("");
      setNewPriority("medium");
      setFilter("all");
    } catch (error) {
      if (isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) {
        logAuthFailure("Görev ekleme", error);
        setTaskActionError("Görev eklenemedi. Lütfen tekrar dene.");
      }
    } finally {
      if (isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) setAddingTask(false);
    }
  }

  async function updateTask(taskId: string, changes: TaskChanges): Promise<boolean> {
    if (!listId) {
      setTaskActionError(`${area === "personal" ? "Kişisel listen" : "Çalışma Alanı listen"} hazır değil. Görevlerini yeniden yükleyip tekrar dene.`);
      return false;
    }

    const operationSessionVersion = sessionVersion.current;
    const operationAreaVersion = areaVersion.current;
    const operationListId = listId;
    setTaskBusy(taskId, true);
    setTaskActionError("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tasks")
        .update(changes)
        .eq("id", taskId)
        .eq("list_id", operationListId)
        .select(taskColumns)
        .single();
      if (error) throw error;
      if (!data) throw new Error("Görev güncelleme yanıtı boş döndü.");
      if (!isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) return false;

      const updatedTask = toTask(data as unknown as TaskRecord);
      setTasks((current) => sortTasks(current.map((task) => task.id === taskId ? updatedTask : task)));
      return true;
    } catch (error) {
      if (isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) {
        logAuthFailure("Görev güncelleme", error);
        setTaskActionError("Görev güncellenemedi. Lütfen tekrar dene.");
      }
      return false;
    } finally {
      if (isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) setTaskBusy(taskId, false);
    }
  }

  async function deleteTask(taskId: string) {
    if (!listId) {
      setTaskActionError(`${area === "personal" ? "Kişisel listen" : "Çalışma Alanı listen"} hazır değil. Görevlerini yeniden yükleyip tekrar dene.`);
      return;
    }

    const operationSessionVersion = sessionVersion.current;
    const operationAreaVersion = areaVersion.current;
    const operationListId = listId;
    setTaskBusy(taskId, true);
    setTaskActionError("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tasks")
        .delete()
        .eq("id", taskId)
        .eq("list_id", operationListId)
        .select("id")
        .single();
      if (error) throw error;
      if (!data) throw new Error("Silinen görev doğrulanamadı.");
      if (!isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) return;
      setTasks((current) => current.filter((task) => task.id !== taskId));
    } catch (error) {
      if (isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) {
        logAuthFailure("Görev silme", error);
        setTaskActionError("Görev silinemedi. Lütfen tekrar dene.");
      }
    } finally {
      if (isCurrentOperation(operationSessionVersion, operationAreaVersion, operationListId)) setTaskBusy(taskId, false);
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = editTitle.trim();
    if (!title || editingId === null) return;
    if (descriptionLength(editDescription) > 1000) {
      setTaskActionError("Açıklama en fazla 1000 karakter olabilir.");
      return;
    }
    const updated = await updateTask(editingId, {
      title,
      description: editDescription.trim() ? editDescription : null,
      priority: editPriority,
    });
    if (!updated) return;
    setEditingId(null);
    setEditTitle("");
    setEditDescription("");
    setEditPriority("medium");
  }

  function handleEditKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setEditingId(null);
      setEditTitle("");
      setEditDescription("");
      setEditPriority("medium");
    }
  }

  return (
    <DashboardFrame
      firstName={firstName}
      lastName={lastName}
      taskCount={tasks.length}
      activeArea={area}
      onSelectArea={selectArea}
    >
          <div className="app-content-enter dashboard-stagger mx-auto mt-6 w-full max-w-[740px] sm:mt-10">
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
              <div className="ml-[52px] mt-3 min-w-0">
                <label htmlFor="new-description" className="mb-1.5 block text-xs font-medium text-secondary">Açıklama (İsteğe bağlı)</label>
                <textarea
                  id="new-description"
                  value={newDescription}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (descriptionLength(value) <= 1000) setNewDescription(value);
                  }}
                  rows={3}
                  placeholder="Görev hakkında birkaç ayrıntı ekle..."
                  className="min-h-20 w-full resize-y rounded-control border border-border bg-secondary-surface px-3 py-2.5 text-sm leading-5 text-main outline-none transition placeholder:text-secondary focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                <p aria-live="polite" className="mt-1 text-right text-[10px] tabular-nums text-secondary">{descriptionLength(newDescription)}/1000</p>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-border/70 pl-[52px] pt-2">
                <label htmlFor="new-priority" className="text-xs font-medium text-secondary">Öncelik</label>
                <select id="new-priority" value={newPriority} onChange={(event) => setNewPriority(event.target.value as Priority)} className="min-h-12 w-[140px] rounded-control border border-border bg-secondary-surface px-4 text-sm font-medium text-main outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 sm:min-h-11 sm:w-auto sm:px-3 sm:text-xs">
                  {priorities.map((priority) => <option key={priority.id} value={priority.id} className="py-2 text-sm sm:py-0 sm:text-xs">{priority.label}</option>)}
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
                        <form onSubmit={saveEdit} className="flex min-w-0 flex-1 flex-col items-stretch gap-2">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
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
                            <button type="button" onClick={() => { setEditingId(null); setEditTitle(""); setEditDescription(""); setEditPriority("medium"); }} className="min-h-11 rounded-control px-2 text-xs font-medium text-secondary transition hover:bg-secondary-surface">İptal</button>
                          </div>
                          <div className="min-w-0">
                            <label htmlFor={`edit-description-${task.id}`} className="sr-only">Görev açıklaması</label>
                            <textarea
                              id={`edit-description-${task.id}`}
                              value={editDescription}
                              onChange={(event) => {
                                const value = event.target.value;
                                if (descriptionLength(value) <= 1000) setEditDescription(value);
                              }}
                              rows={3}
                              aria-label="Görev açıklamasını düzenle"
                              className="min-h-20 w-full resize-y rounded-control border border-border bg-secondary-surface px-3 py-2.5 text-sm leading-5 text-main outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                            />
                            <p aria-live="polite" className="mt-1 text-right text-[10px] tabular-nums text-secondary">{descriptionLength(editDescription)}/1000</p>
                          </div>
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
                            {task.description?.trim() && <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-secondary">{task.description}</p>}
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
                              onClick={() => { setEditingId(task.id); setEditTitle(task.title); setEditDescription(task.description ?? ""); setEditPriority(task.priority); }}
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
    </DashboardFrame>
  );
}
