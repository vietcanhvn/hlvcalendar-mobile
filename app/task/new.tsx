import { useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useTheme } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';
import * as Crypto from 'expo-crypto';
import { useAccounts } from '@/hooks/useAccounts';
import { useCalendars } from '@/hooks/useCalendars';
import { useAccountStore } from '@/stores/accountStore';
import { createTaskList, putEvent } from '@/services/nextcloud/caldav';
import { syncCalendarDelta, syncCalendars } from '@/database/sync';
import { describeMutationError } from '@/services/shared/errors';
import {
  ViewContainer, Stack, Typography, IconButton, Spinner, ScreenHeader, TextField, Chip, Toggle, Button,
} from '@/ui/components';
import type { CalendarMeta } from '@/types';


function icsEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ' ' + rest.slice(74);
  }
  out.push(rest);
  return out.join('\r\n');
}

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function buildVtodoIcs(uid: string, title: string, notes: string, due?: Date): string {
  const now = new Date();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HaiLua//HaiLua Calendar//VI',
    'BEGIN:VTODO',
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    `CREATED:${utcStamp(now)}`,
    `LAST-MODIFIED:${utcStamp(now)}`,
    `SUMMARY:${icsEscape(title)}`,
    'STATUS:NEEDS-ACTION',
  ];
  if (notes.trim()) lines.push(`DESCRIPTION:${icsEscape(notes.trim())}`);
  if (due) lines.push(`DUE;VALUE=DATE:${dayjs(due).format('YYYYMMDD')}`);
  lines.push('END:VTODO', 'END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function isWritableTaskList(c: CalendarMeta): boolean {
  return c.supportsTasks !== false && !c.isReadOnly && !c.isSubscribed
    && !/app-generated--deck--board-/.test(c.url);
}

export default function NewTaskScreen() {
  const { date, list: listParam } = useLocalSearchParams<{ date?: string; list?: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const activeAccountId = useAccountStore((s) => s.activeAccountId);
  const accounts = useAccounts();
  const account = accounts.find((a) => a.id === activeAccountId) ?? null;
  const { data: calendars = [] } = useCalendars(account);
  const lists = useMemo(() => calendars.filter(isWritableTaskList), [calendars]);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [listId, setListId] = useState<string | null>(listParam ?? null);
  const [hasDue, setHasDue] = useState(!!date);
  const [due, setDue] = useState<Date>(date ? new Date(date) : new Date());
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creatingList, setCreatingList] = useState(false);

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

  const list = lists.find((l) => l.id === listId) ?? lists[0];

  async function save() {
    if (!account || !list || saving) return;
    if (!title.trim()) {
      Alert.alert(t('task.titleRequired'));
      return;
    }
    setSaving(true);
    try {
      const uid = Crypto.randomUUID();
      await putEvent(account, list, uid, buildVtodoIcs(uid, title.trim(), notes, hasDue ? due : undefined));
      await syncCalendarDelta(account, list).catch(() => undefined);
      router.back();
    } catch (error) {
      Alert.alert(t('task.createFailed'), describeMutationError(error));
    } finally {
      setSaving(false);
    }
  }

  function onAndroidDate(e: DateTimePickerEvent, d?: Date) {
    setShowAndroidPicker(false);
    if (e.type === 'set' && d) setDue(d);
  }

  return (
    <ViewContainer>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <ScreenHeader
          title={t('task.newTask')}
          onBack={() => router.back()}
          right={
            <IconButton
              testID="task-form-save"
              glass
              round
              size={40}
              onPress={save}
              accessibilityRole="button"
              accessibilityLabel={t('task.save')}
            >
              {saving ? <Spinner /> : <Check size={22} color={colors.primary} />}
            </IconButton>
          }
        />
        {!account ? null : lists.length === 0 ? (
          <Stack flex vAlign="center" hAlign="center" gap={16} style={styles.pad}>
            <Typography variant="body1" color="secondary">{t('task.noLists')}</Typography>
            <Button testID="task-create-list" title={t('task.createList')} loading={creatingList} onPress={addTaskList} />
          </Stack>
        ) : (
          <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
            <Stack gap={16}>
              <TextField
                testID="task-title"
                label={t('task.title')}
                placeholder={t('task.titlePlaceholder')}
                value={title}
                onChangeText={setTitle}
                autoFocus
                returnKeyType="done"
              />
              <View>
                <Typography variant="body2" color="secondary" style={styles.label}>{t('task.list')}</Typography>
                <View style={styles.chips}>
                  {lists.map((l) => (
                    <Chip key={l.id} small active={l.id === list?.id} activeColor={l.color} onPress={() => setListId(l.id)}>
                      {l.displayName}
                    </Chip>
                  ))}
                </View>
              </View>
              <View style={styles.row}>
                <Typography variant="body1">{t('task.hasDue')}</Typography>
                <Toggle value={hasDue} onValueChange={setHasDue} />
              </View>
              {hasDue && (Platform.OS === 'ios' ? (
                <DateTimePicker value={due} mode="date" display="inline" onChange={(_, d) => d && setDue(d)} />
              ) : (
                <>
                  <Chip onPress={() => setShowAndroidPicker(true)}>{dayjs(due).format('L')}</Chip>
                  {showAndroidPicker && <DateTimePicker value={due} mode="date" onChange={onAndroidDate} />}
                </>
              ))}
              <TextField
                label={t('task.notes')}
                value={notes}
                onChangeText={setNotes}
                multiline
                style={styles.notes}
              />
            </Stack>
          </ScrollView>
        )}
      </SafeAreaView>
    </ViewContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 16 },
  label: { marginLeft: 2, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  notes: { minHeight: 90, textAlignVertical: 'top' },
});
