import { useCallback, useEffect, useRef, useState } from 'react';
import ICAL from 'ical.js';
import { fetchTaskObjects } from '@/services/nextcloud/caldav';
import type { Account, CalendarMeta } from '@/types';

export type TaskItem = {
  uid: string;
  href: string;
  listId: string;
  listName: string;
  color: string;
  summary: string;
  description?: string;
  due?: Date;
  dueIsDate: boolean;
  completed: boolean;
  completedAt?: Date;
  priority: number;
  isRecurring: boolean;
  readOnly: boolean;
};

function parseTasks(ics: string, href: string, list: CalendarMeta, readOnly: boolean): TaskItem[] {
  const out: TaskItem[] = [];
  try {
    const root = new ICAL.Component(ICAL.parse(ics));
    for (const todo of root.getAllSubcomponents('vtodo')) {
      if (todo.getFirstProperty('recurrence-id')) continue;
      const uid = String(todo.getFirstPropertyValue('uid') ?? href);
      const dueProp = todo.getFirstPropertyValue('due') as ICAL.Time | null;
      const status = String(todo.getFirstPropertyValue('status') ?? '').toUpperCase();
      const completedProp = todo.getFirstPropertyValue('completed') as ICAL.Time | null;
      const percent = Number(todo.getFirstPropertyValue('percent-complete') ?? 0);
      out.push({
        uid,
        href,
        listId: list.id,
        listName: list.displayName,
        color: list.color,
        summary: String(todo.getFirstPropertyValue('summary') ?? ''),
        description: (todo.getFirstPropertyValue('description') as string | null) ?? undefined,
        due: dueProp ? dueProp.toJSDate() : undefined,
        dueIsDate: !!dueProp?.isDate,
        completed: status === 'COMPLETED' || !!completedProp || percent >= 100,
        completedAt: completedProp ? completedProp.toJSDate() : undefined,
        priority: Number(todo.getFirstPropertyValue('priority') ?? 0),
        isRecurring: !!todo.getFirstProperty('rrule'),
        readOnly,
      });
    }
  } catch {
    return out;
  }
  return out;
}

export function isTaskList(calendar: CalendarMeta): boolean {
  return calendar.supportsTasks !== false;
}

export function isDeckBoardList(calendar: CalendarMeta): boolean {
  return /app-generated--deck--board-/.test(calendar.url);
}

export function useTaskItems(account: Account | null, lists: CalendarMeta[]) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const latest = useRef(0);
  const listKey = lists.map((l) => `${l.id}:${l.ctag}`).join('|');

  const reload = useCallback(async () => {
    if (!account) return;
    const run = ++latest.current;
    setLoading(true);
    try {
      const results = await Promise.allSettled(lists.map(async (list) => {
        const items = await fetchTaskObjects(account, list);
        const readOnly = !!list.isReadOnly || !!list.isSubscribed;
        return items.flatMap(({ ics, href }) => parseTasks(ics, href, list, readOnly));
      }));
      if (run !== latest.current) return;
      const all: TaskItem[] = [];
      for (const result of results) if (result.status === 'fulfilled') all.push(...result.value);
      setTasks(all);
      const failure = results.find((r) => r.status === 'rejected');
      setError(failure && failure.status === 'rejected' ? failure.reason : null);
    } finally {
      if (run === latest.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id, listKey]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { tasks, setTasks, loading, error, reload };
}
