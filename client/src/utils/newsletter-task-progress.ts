import type { NewsletterTaskStatus, NewsletterWithUser } from "@shared/schema";

type TaskState = "pending" | "running" | "completed" | "failed";
type Task = "validation" | "sending" | "analytics";
export type TaskStates = Record<Task, TaskState>;

export const analyticsWindowMs = 24 * 60 * 60 * 1000;

export function getTaskStates(
  status: NewsletterWithUser["status"],
  tasks: Pick<NewsletterTaskStatus, "taskType" | "status">[],
  analyticsEnd: number,
  now: number,
): TaskStates {
  // A send can advance before its individual task records are updated.
  function stateOf(type: Task, complete: boolean, running: boolean): TaskState {
    const recorded = tasks.find((task) => task.taskType === type)?.status;
    if (complete && type !== "analytics") return "completed";
    if (recorded === "failed" || (type === "sending" && status === "failed")) return "failed";
    if (complete || recorded === "completed") return "completed";
    if (running || recorded === "running" || recorded === "in_progress") return "running";
    return "pending";
  }

  return {
    validation: stateOf(
      "validation",
      ["ready_to_send", "sending", "sent"].includes(status),
      status === "scheduled",
    ),
    sending: stateOf("sending", status === "sent", status === "sending"),
    analytics: stateOf(
      "analytics",
      analyticsEnd > 0 && now >= analyticsEnd,
      analyticsEnd > now && ["sent", "sending"].includes(status),
    ),
  };
}
