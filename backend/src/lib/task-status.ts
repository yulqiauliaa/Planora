import { TaskStatus } from '@prisma/client';

const allowedTransitions: Record<TaskStatus, TaskStatus[]> = {
  TODO: [TaskStatus.IN_PROGRESS],
  IN_PROGRESS: [TaskStatus.TODO, TaskStatus.DONE],
  DONE: [TaskStatus.IN_PROGRESS],
};

export function isAllowedTaskStatusTransition(current: TaskStatus, next: TaskStatus): boolean {
  return allowedTransitions[current].includes(next);
}
