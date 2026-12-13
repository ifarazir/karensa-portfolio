"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarDays, GripVertical } from "lucide-react";
import { toast } from "sonner";
import { canMoveTask } from "@/lib/portal/task-flow";
import { cn } from "@/lib/utils";
import { Badge, PRIORITY_TONE, TASK_TONE } from "./ui";

export type BoardTask = {
  id: string;
  ref: string;
  title: string;
  status: string;
  priority: string;
  assignee: string;
  due: string | null;
};

export type BoardLabels = {
  statuses: Record<string, string>;
  priorities: Record<string, string>;
  empty: string;
  moved: string; // contains {status}
  moveFailed: string;
  notAllowed: string; // {from} {to}
  instructions: string;
  picked: string; // {task}
  over: string; // {task} {status}
  dropped: string; // {task} {status}
  cancelled: string; // {task}
};

const fill = (s: string, values: Record<string, string>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");

/**
 * Kanban board for a project's tasks: one column per status. Team members who
 * manage the project drag cards between columns (mouse, touch or keyboard);
 * the move shows at once and is saved through the same server action as the
 * status form on the task page.
 */
export default function TaskBoard({
  tasks,
  statuses,
  locale,
  canMove,
  labels,
  updateTaskStatus,
}: {
  tasks: BoardTask[];
  statuses: string[];
  locale: string;
  canMove: boolean;
  labels: BoardLabels;
  updateTaskStatus: (form: FormData) => Promise<void>;
}) {
  const [items, setItems] = useState(tasks);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [, start] = useTransition();
  // A stable id keeps dnd-kit's aria-describedby the same on server and client.
  const dndId = useId();
  // A drop can end over a card's link; swallow the click that follows it.
  const justDropped = useRef(false);

  // Server data wins once the page revalidates.
  useEffect(() => setItems(tasks), [tasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // On touch, a short press starts the drag so the board can still scroll.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const byId = new Map(items.map((t) => [t.id, t]));
  const active = activeId ? byId.get(activeId) : undefined;
  const name = (id: string | number) => byId.get(String(id))?.ref ?? "";
  const status = (id: string | number | undefined) => (id ? labels.statuses[String(id)] ?? "" : "");

  const announcements: Announcements = {
    onDragStart: ({ active }) => fill(labels.picked, { task: name(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? fill(labels.over, { task: name(active.id), status: status(over.id) }) : undefined,
    onDragEnd: ({ active, over }) =>
      over ? fill(labels.dropped, { task: name(active.id), status: status(over.id) }) : undefined,
    onDragCancel: ({ active }) => fill(labels.cancelled, { task: name(active.id) }),
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    justDropped.current = true;
    setTimeout(() => (justDropped.current = false), 0);
    const task = byId.get(String(e.active.id));
    const to = e.over ? String(e.over.id) : null;
    if (!task || !to || to === task.status) return;
    if (!canMoveTask(task.status, to)) {
      toast.error(fill(labels.notAllowed, { from: labels.statuses[task.status], to: labels.statuses[to] }));
      return;
    }

    const from = task.status;
    setItems((list) => list.map((t) => (t.id === task.id ? { ...t, status: to } : t)));
    start(async () => {
      const fd = new FormData();
      fd.set("locale", locale);
      fd.set("taskId", task.id);
      fd.set("status", to);
      try {
        await updateTaskStatus(fd);
        toast.success(fill(labels.moved, { status: labels.statuses[to] }));
      } catch {
        setItems((list) => list.map((t) => (t.id === task.id ? { ...t, status: from } : t)));
        toast.error(labels.moveFailed);
      }
    });
  };

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{ announcements, screenReaderInstructions: { draggable: labels.instructions } }}
    >
      <div
        className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0"
        onClickCapture={(e) => {
          if (justDropped.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {statuses.map((s) => {
          const cards = items.filter((t) => t.status === s);
          return (
            <Column
              key={s}
              id={s}
              title={labels.statuses[s]}
              count={cards.length}
              locale={locale}
              blocked={!!active && s !== active.status && !canMoveTask(active.status, s)}
            >
              {cards.length === 0 ? (
                <p className="rounded-md border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                  {labels.empty}
                </p>
              ) : (
                cards.map((t) => (
                  <DraggableCard key={t.id} task={t} locale={locale} labels={labels} disabled={!canMove} />
                ))
              )}
            </Column>
          );
        })}
      </div>

      <DragOverlay dropAnimation={null}>
        {active ? <Card task={active} locale={locale} labels={labels} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  id,
  title,
  count,
  locale,
  blocked,
  children,
}: {
  id: string;
  title: string;
  count: number;
  locale: string;
  /** The dragged task can't move here from its status. */
  blocked: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      className={cn(
        "flex w-[17rem] shrink-0 snap-start flex-col rounded-xl border bg-muted/40 transition-colors lg:w-auto lg:min-w-[12rem] lg:flex-1",
        isOver && !blocked && "border-primary/40 bg-accent",
        blocked && "opacity-40",
      )}
    >
      <header className="flex items-center gap-2 px-3 py-2.5">
        <Badge tone={TASK_TONE[id]} className="border-transparent bg-transparent px-0 text-sm font-semibold text-foreground">
          {title}
        </Badge>
        <span className="ms-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted-foreground/15 px-1.5 text-xs tabular-nums text-muted-foreground">
          {new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US").format(count)}
        </span>
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">{children}</div>
    </section>
  );
}

function DraggableCard({
  task,
  locale,
  labels,
  disabled,
}: {
  task: BoardTask;
  locale: string;
  labels: BoardLabels;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, disabled });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // Without move rights the card is only a link; keep it out of the drag tab order.
      tabIndex={disabled ? -1 : attributes.tabIndex}
      className={cn(
        "rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
        !disabled && "cursor-grab touch-manipulation active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
    >
      <Card task={task} locale={locale} labels={labels} draggable={!disabled} />
    </div>
  );
}

function Card({
  task,
  locale,
  labels,
  draggable = false,
  overlay = false,
}: {
  task: BoardTask;
  locale: string;
  labels: BoardLabels;
  draggable?: boolean;
  overlay?: boolean;
}) {
  return (
    <article
      className={cn(
        "group relative rounded-lg border bg-card p-3 text-card-foreground shadow-sm transition-shadow hover:shadow",
        overlay && "rotate-1 cursor-grabbing shadow-lg ring-1 ring-primary/20",
      )}
    >
      <div className="mb-1.5 flex items-center gap-2">
        <span className="font-mono text-xs text-muted-foreground" dir="ltr">{task.ref}</span>
        {(task.priority === "high" || task.priority === "urgent") && (
          <Badge tone={PRIORITY_TONE[task.priority]} className="px-1.5 py-0 text-[11px]">
            {labels.priorities[task.priority]}
          </Badge>
        )}
        {draggable && (
          <GripVertical className="ms-auto size-4 text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
        )}
      </div>
      <Link
        href={`/${locale}/portal/tasks/${task.id}`}
        className="line-clamp-2 text-sm font-medium leading-6 after:absolute after:inset-0 focus-visible:outline-none"
        dir="auto"
        draggable={false}
        tabIndex={overlay ? -1 : undefined}
      >
        {task.title}
      </Link>
      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">{task.assignee}</span>
        {task.due && (
          <span className="inline-flex shrink-0 items-center gap-1">
            <CalendarDays className="size-3.5" aria-hidden />
            {task.due}
          </span>
        )}
      </div>
    </article>
  );
}
