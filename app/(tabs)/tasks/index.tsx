import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter, useTheme } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Check, Circle, CheckCircle2 } from 'lucide-react-native';
import dayjs from 'dayjs';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import { useAccounts } from '@/hooks/useAccounts';
import { useCalendars } from '@/hooks/useCalendars';
import { useAccountStore } from '@/stores/accountStore';
import { createTaskList, deleteEvent, fetchEventIcs, updateEvent } from '@/services/nextcloud/caldav';
import { syncCalendars } from '@/database/sync';
import { describeMutationError } from '@/services/shared/errors';
import { setVtodoCompleted } from '@/utils/vtodo';
import { CalendarFab } from '@/features/calendar/components/CalendarFab';
import { isTaskList, useTaskItems, type TaskItem } from '@/features/tasks/useTaskLists';
import { ViewContainer, Stack, Typography, ScreenHeader, Chip, Toggle, Button } from '@/ui/components';

dayjs.extend(localizedFormat);

const ALL = '__all__';

function dueLabel(task: TaskItem, t: (key: string) => string): string | null {
  if (!task.due) return null;
  const due = dayjs(task.due);
  const today = dayjs().startOf('day');
  if (due.isSame(today, 'day')) return task.dueIsDate ? t('tasks.today') : `${t('tasks.today')} ${due.format('HH:mm')}`;
  if (due.isSame(today.add(1, 'day'), 'day')) return t('tasks.tomorrow');
  return task.dueIsDate ? due.format('L') : due.format('L HH:mm');
}

function isOverdue(task: TaskItem): boolean {
  if (!task.due || task.completed) return false;
  return task.dueIsDate ? dayjs(task.due).isBefore(dayjs().startOf('day')) : task.due.getTime() < Date.now();
}

export default function TasksScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const activeAccountId = useAccountStore((s) => s.activeAccountId);
  const accounts = useAccounts();
  const account = accounts.find((a) => a.id === activeAccountId) ?? null;
  const { data: calendars = [] } = useCalendars(account);
  const lists = useMemo(() => calendars.filter(isTaskList), [calendars]);
  const { tasks, setTasks, loading, reload } = useTaskItems(account, lists);

  const [filter, setFilter] = useState<string>(ALL);
  const [showCompleted, setShowCompleted] = useState(false);
  const [creatingList, setCreatingList] = useState(false);

  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  const visible = useMemo(() => {
    const filtered = tasks.filter((task) => (filter === ALL || task.listId === filter) && (showCompleted || !task.completed));
    return filtered.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.completed && b.completed) return (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0);
      if (!!a.due !== !!b.due) return a.due ? -1 : 1;
      if (a.due && b.due && a.due.getTime() !== b.due.getTime()) return a.due.getTime() - b.due.getTime();
      return a.summary.localeCompare(b.summary);
    });
  }, [tasks, filter, showCompleted]);

  const toggle = useCallback(async (task: TaskItem) => {
    if (!account || task.readOnly) return;
    const next = !task.completed;
    setTasks((prev) => prev.map((x) => (x.href === task.href && x.uid === task.uid ? { ...x, completed: next, completedAt: next ? new Date() : undefined } : x)));
    try {
      const ics = await fetchEventIcs(account, task.href);
      await updateEvent(account, task.href, setVtodoCompleted(ics, next));
    } catch (error) {
      setTasks((prev) => prev.map((x) => (x.href === task.href && x.uid === task.uid ? { ...x, completed: task.completed, completedAt: task.completedAt } : x)));
      Alert.alert(t('event.errorUpdateFailed'), describeMutationError(error));
    }
  }, [account, setTasks, t]);

  const remove = useCallback(async (task: TaskItem) => {
    if (!account) return;
    setTasks((prev) => prev.filter((x) => x.href !== task.href));
    try {
      await deleteEvent(account, task.href);
    } catch (error) {
      void reload();
      Alert.alert(t('tasks.deleteFailed'), describeMutationError(error));
    }
  }, [account, reload, setTasks, t]);

  const openActions = useCallback((task: TaskItem) => {
    const buttons: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] = [];
    if (!task.readOnly) {
      buttons.push({ text: task.completed ? t('task.markNotCompleted') : t('task.markCompleted'), onPress: () => { void toggle(task); } });
      buttons.push({ text: t('tasks.delete'), style: 'destructive', onPress: () => { void remove(task); } });
    }
    buttons.push({ text: t('task.cancel'), style: 'cancel' });
    Alert.alert(task.summary || t('task.pending'), [task.listName, task.description].filter(Boolean).join('\n\n'), buttons);
  }, [remove, t, toggle]);

  async function addTaskList() {
    if (!account || creatingList) return;
    setCreatingList(true);
    try {
      await createTaskList(account, t('task.defaultListName'));
      await syncCalendars(account);
    } catch (error) {
      Alert.alert(t('task.createListFailed'), describeMutationError(error));
    } finally {
      setCreatingList(false);
    }
  }

  const renderItem = useCallback(({ item }: { item: TaskItem }) => {
    const label = dueLabel(item, t);
    const overdue = isOverdue(item);
    return (
      <Pressable testID={`task-row-${item.uid}`} onPress={() => openActions(item)} style={[styles.row, { borderBottomColor: colors.border }]}>
        <Pressable hitSlop={12} onPress={() => { void toggle(item); }} accessibilityRole="checkbox" accessibilityState={{ checked: item.completed }}>
          {item.completed
            ? <CheckCircle2 size={26} color={item.color} />
            : <Circle size={26} color={item.color} strokeWidth={2.2} />}
        </Pressable>
        <View style={styles.rowText}>
          <Typography variant="body1" numberOfLines={2} style={item.completed ? styles.done : undefined}>
            {item.summary || t('task.pending')}
          </Typography>
          <Typography variant="body2" color="secondary" numberOfLines={1}>
            {[label, item.listName].filter(Boolean).join(' · ')}
            {overdue ? ` · ${t('tasks.overdue')}` : ''}
          </Typography>
        </View>
        {overdue ? <View style={[styles.dot, { backgroundColor: '#e5484d' }]} /> : null}
      </Pressable>
    );
  }, [colors.border, openActions, t, toggle]);

  return (
    <ViewContainer>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <ScreenHeader title={t('tasks.title')} />
        {account && lists.length === 0 ? (
          <Stack flex vAlign="center" hAlign="center" gap={16} style={styles.pad}>
            <Typography variant="body1" color="secondary">{t('task.noLists')}</Typography>
            <Button testID="tasks-create-list" title={t('task.createList')} loading={creatingList} onPress={addTaskList} />
          </Stack>
        ) : (
          <>
            <View style={styles.filters}>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={[{ id: ALL, displayName: t('tasks.all'), color: colors.primary }, ...lists]}
                keyExtractor={(l) => l.id}
                contentContainerStyle={styles.chips}
                renderItem={({ item: l }) => (
                  <Chip small active={filter === l.id} activeColor={l.color} onPress={() => setFilter(l.id)}>
                    {l.displayName}
                  </Chip>
                )}
              />
              <View style={styles.completedRow}>
                <Typography variant="body2" color="secondary">{t('tasks.showCompleted')}</Typography>
                <Toggle value={showCompleted} onValueChange={setShowCompleted} />
              </View>
            </View>
            <FlatList
              data={visible}
              keyExtractor={(task) => `${task.href}#${task.uid}`}
              renderItem={renderItem}
              refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { void reload(); }} />}
              contentContainerStyle={visible.length === 0 ? styles.emptyContainer : styles.listContent}
              ListEmptyComponent={loading ? null : (
                <Stack vAlign="center" hAlign="center" gap={8}>
                  <Check size={40} color={colors.primary} />
                  <Typography variant="body1" color="secondary">{t('tasks.empty')}</Typography>
                </Stack>
              )}
            />
          </>
        )}
      </SafeAreaView>
      {lists.length > 0 ? (
        <CalendarFab onPress={() => router.push({ pathname: '/task/new', params: filter !== ALL ? { list: filter } : {} })} />
      ) : null}
    </ViewContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 24 },
  filters: { paddingBottom: 4 },
  chips: { paddingHorizontal: 16, gap: 8 },
  completedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, gap: 2 },
  done: { textDecorationLine: 'line-through', opacity: 0.55 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  listContent: { paddingBottom: 120 },
  emptyContainer: { flexGrow: 1, justifyContent: 'center', paddingBottom: 120 },
});
