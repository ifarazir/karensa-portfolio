/**
 * Where a task may go from each status. The task page offers only these as
 * buttons, the board refuses other drops, and the server rejects the rest, so
 * a task can't skip a step by a slip of the hand (todo straight to test).
 * The first entry is the usual next step and gets the primary button.
 * Plain data with no imports: the board (a client component) uses it too.
 */
export const TASK_NEXT = {
  todo: ["in_progress", "on_hold"],
  in_progress: ["ready_for_test", "on_hold"],
  ready_for_test: ["done", "in_progress", "on_hold"],
  on_hold: ["in_progress", "todo"],
  done: ["in_progress"],
} as const satisfies Record<string, readonly string[]>;

export function canMoveTask(from: string, to: string): boolean {
  const next: readonly string[] | undefined = TASK_NEXT[from as keyof typeof TASK_NEXT];
  return !!next && next.includes(to);
}
