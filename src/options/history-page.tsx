// Everyone this browser saved, newest first: what was saved, where it went, whether they were approved. Kept in
// this browser only, and exportable as a CSV file.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { sendMessage } from '../shared/messages';
import { changeSettings, clearHistory } from '../shared/storage';
import type { HistoryEntry, Settings } from '../shared/types';
import { CircleCheck, CircleX, Download, RotateCcw, ScrollText, Search, Trash } from 'lucide-preact';
import { BusyButton, Card, PageHeader, Pill, Switch } from './controls';
import { IconTile } from './icons';
import { historyAsCsv } from './csv';

/** How many entries are drawn at first. A long history is shown in pages so the page stays quick. */
const ENTRIES_PER_PAGE = 100;

function matches(entry: HistoryEntry, groupKey: string, search: string): boolean {
  const isInGroup = groupKey === '' || entry.groupKey === groupKey;
  const wanted = search.trim().toLowerCase();
  const text = [entry.personName, entry.duplicateCheckValue, ...entry.row.map(value => value.value)].join(' ').toLowerCase();
  return isInGroup && (wanted === '' || text.includes(wanted));
}

function downloadCsv(entries: HistoryEntry[]): void {
  const file = new Blob([historyAsCsv(entries)], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `facebook-group-intake-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function WhereItWent({ entry }: { entry: HistoryEntry }): JSX.Element {
  return (
    <>
      {entry.results.map(result => {
        const failed = result.outcome.status === 'failed';
        const words = result.outcome.status === 'added' ? 'added' : result.outcome.status === 'alreadyThere' ? 'already there' : 'failed';
        return (
          <span key={result.destinationId} title={result.outcome.status === 'failed' ? result.outcome.message : undefined}>
            <Pill tone={failed ? 'bad' : 'good'}>
              {failed ? <CircleX size={12} strokeWidth={2.5} aria-hidden="true" /> : <CircleCheck size={12} strokeWidth={2.5} aria-hidden="true" />}
              {result.destinationName}: {words}
            </Pill>
          </span>
        );
      })}
    </>
  );
}

/** "Send again" for someone whose save failed: to the destinations that didn't take them, nothing approved. */
function SendAgain({ entry }: { entry: HistoryEntry }): JSX.Element | null {
  const [problem, setProblem] = useState('');
  const canSendAgain = !entry.wasSaved && entry.row.length > 0;
  if (!canSendAgain) {
    return null;
  }

  const sendAgain = async (): Promise<void> => {
    setProblem('');
    try {
      const answer = await sendMessage({ type: 'resendEntry', historyId: entry.id });
      if (answer.status === 'failed') setProblem(answer.message);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <div class="resend">
      <BusyButton label="Send again" busyLabel="Sending…" icon={RotateCcw} onClick={sendAgain} />
      {problem ? <span class="test-result is-bad">{problem}</span> : null}
    </div>
  );
}

export function HistoryPage({ history, settings }: { history: HistoryEntry[]; settings: Settings }): JSX.Element {
  const [groupKey, setGroupKey] = useState('');
  const [search, setSearch] = useState('');
  const [shownCount, setShownCount] = useState(ENTRIES_PER_PAGE);

  const found = history.filter(entry => matches(entry, groupKey, search));
  // Choosing a group, and the Group column, only say something when there are several groups.
  const hasSeveralGroups = settings.groups.length > 1;
  const showsGroupColumn = hasSeveralGroups && groupKey === '';
  const shown = found.slice(0, shownCount);

  const clear = (): void => {
    const isSure = window.confirm('Clear the history in this browser? People already saved to your sheet or list stay there, but the extension forgets it saved them.');
    if (isSure) {
      void clearHistory();
    }
  };

  return (
    <div class="page">
      <PageHeader
        picture={<IconTile icon={ScrollText} size={48} />}
        title="History"
        lead="Everyone this browser saved: where they went and whether they were approved."
        actions={
          <button type="button" class="button is-primary" disabled={found.length === 0} onClick={() => downloadCsv(found)}>
            <Download size={16} strokeWidth={2.25} aria-hidden="true" />
            Download CSV
          </button>
        }
      />

      <Card>
        <Switch
          isOn={settings.keepsHistory}
          label="Keep what was saved in this browser"
          hint="Off: only the duplicate check's value (usually the email address) is kept, because the check needs it. Nothing here ever leaves your computer."
          onChange={isOn => void changeSettings(stored => (stored.keepsHistory = isOn))}
        />

        <div class="filter-row">
          {hasSeveralGroups ? (
            <select class="select" aria-label="Group" value={groupKey} onChange={event => setGroupKey(event.currentTarget.value)}>
              <option value="">Every group</option>
              {settings.groups.map(group => (
                <option key={group.groupKey} value={group.groupKey}>
                  {group.groupName}
                </option>
              ))}
            </select>
          ) : null}
          <label class="search-box">
            <Search size={16} strokeWidth={2} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search by name, email or any saved value"
              aria-label="Search"
              value={search}
              onInput={event => setSearch(event.currentTarget.value)}
            />
          </label>
        </div>

        {found.length === 0 ? (
          <p class="notice">{history.length === 0 ? 'Nobody has been saved yet. People show up here as you approve them.' : 'Nobody matches that search.'}</p>
        ) : (
          <div class="table-scroll">
            <table class="history">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Person</th>
                  {showsGroupColumn ? <th>Group</th> : null}
                  <th>Saved to</th>
                  <th>Approved</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(entry => (
                  <tr key={entry.id}>
                    <td class="history-when">
                      {new Date(entry.savedAt).toLocaleDateString()}
                      <span class="hint">{new Date(entry.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                    </td>
                    <td>
                      <strong>{entry.personName || '(name not kept)'}</strong>
                      <br />
                      <span class="hint">{entry.duplicateCheckValue}</span>
                    </td>
                    {showsGroupColumn ? <td>{entry.groupName}</td> : null}
                    <td>
                      <WhereItWent entry={entry} />
                      <SendAgain entry={entry} />
                    </td>
                    <td class="history-approved">{entry.wasApproved ? <Pill tone="good">Approved</Pill> : <Pill tone="plain">Not approved</Pill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {found.length > shown.length ? (
          <button type="button" class="button is-quiet" onClick={() => setShownCount(shownCount + ENTRIES_PER_PAGE)}>
            Show {Math.min(ENTRIES_PER_PAGE, found.length - shown.length)} more
          </button>
        ) : null}
      </Card>

      <footer class="page-foot">
        <button type="button" class="link-button is-danger" disabled={history.length === 0} onClick={clear}>
          <Trash size={15} strokeWidth={2} aria-hidden="true" />
          Clear the history
        </button>
      </footer>
    </div>
  );
}
