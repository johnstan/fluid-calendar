import { HiOutlineClock } from "react-icons/hi";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { format, newDate } from "@/lib/date-utils";
import { logger } from "@/lib/logger";
import {
  POSTPONE_OPTIONS,
  clearPostponeUpdates,
  postponeUpdates,
} from "@/lib/postpone";
import { cn } from "@/lib/utils";

import { useTaskStore } from "@/store/task";

import { Task } from "@/types/task";

const LOG_SOURCE = "PostponeMenu";

export function isPostponed(task: Pick<Task, "postponedUntil">): boolean {
  return !!task.postponedUntil && newDate(task.postponedUntil) > newDate();
}

/** Postpone a task by 1h/3h/1d/1w (or end a running postpone) */
export async function postponeTask(taskId: string, duration: string | null) {
  try {
    await useTaskStore
      .getState()
      .updateTask(
        taskId,
        duration ? postponeUpdates(duration) : clearPostponeUpdates()
      );
  } catch (error) {
    logger.error(
      "Failed to postpone task",
      { taskId, error: error instanceof Error ? error.message : String(error) },
      LOG_SOURCE
    );
  }
}

export function PostponeMenu({ task }: { task: Task }) {
  const postponed = isPostponed(task);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className={cn(
            "h-8 w-8 p-1 text-muted-foreground hover:bg-muted hover:text-primary",
            postponed && "text-amber-600 dark:text-amber-400"
          )}
          onClick={(e) => e.stopPropagation()}
          title={
            postponed
              ? `Postponed until ${format(newDate(task.postponedUntil!), "PPp")}`
              : "Postpone task"
          }
        >
          <HiOutlineClock className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuLabel>Postpone</DropdownMenuLabel>
        {POSTPONE_OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => postponeTask(task.id, option.value)}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
        {postponed && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => postponeTask(task.id, null)}>
              Clear postpone
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
