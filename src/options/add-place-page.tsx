// "Add a place to save": every tool, grouped as people look for them, with a search. Picking one adds it and opens
// its page, where it is set up.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { KeyRound, Lightbulb, Plus, Search } from 'lucide-preact';
import type { GroupSetup } from '../shared/types';
import { BrandMark } from './brand-mark';
import { SUGGEST_BRAND } from './brands';
import { PageHeader } from './controls';
import { OPTION_GROUPS, optionsMatching, type DestinationOption } from './destination-options';
import { IconTile, OPTION_GROUP_ICONS } from './icons';
import { SUGGEST_INTEGRATION_ADDRESS } from './links';
import { goTo, groupAddress } from './navigation';
import { changeGroup } from './use-settings';

function OptionTile({ option, onPick }: { option: DestinationOption; onPick(option: DestinationOption): void }): JSX.Element {
  return (
    <button type="button" class="option-tile" onClick={() => onPick(option)}>
      <BrandMark brand={option.brand} size={36} />
      <span class="option-words">
        <span class="option-name">{option.name}</span>
        <span class="option-lead">{option.lead}</span>
      </span>
      {option.needsNoKey ? null : (
        <span class="option-key" title="Uses an API key from your own account">
          <KeyRound size={14} strokeWidth={2} aria-label="Uses your own API key" />
        </span>
      )}
    </button>
  );
}

export function AddPlacePage({ group }: { group: GroupSetup }): JSX.Element {
  const [search, setSearch] = useState('');
  const found = optionsMatching(search);

  const add = async (option: DestinationOption): Promise<void> => {
    const made = option.make();
    await changeGroup(group.groupKey, stored => void stored.destinations.push(made));
    goTo(groupAddress(group.groupKey, { kind: 'place', destinationId: made.id }));
  };

  return (
    <div class="page">
      <PageHeader
        picture={<IconTile icon={Plus} size={48} />}
        title="Add a place to save"
        lead="Everyone you approve is saved to each place you add. Most need nothing but an address."
      />

      <label class="search-box">
        <Search size={17} strokeWidth={2} aria-hidden="true" />
        <input type="search" placeholder="Search: Mailchimp, Slack, Airtable…" aria-label="Search the tools" value={search} onInput={event => setSearch(event.currentTarget.value)} />
      </label>

      {OPTION_GROUPS.map(groupName => {
        const options = found.filter(option => option.group === groupName);
        if (options.length === 0) return null;
        const GroupIcon = OPTION_GROUP_ICONS[groupName];
        return (
          <section key={groupName} class="option-group" aria-label={groupName}>
            <h2 class="option-group-name">
              <GroupIcon size={16} strokeWidth={2} aria-hidden="true" />
              {groupName}
            </h2>
            <div class="option-grid">
              {options.map(option => (
                <OptionTile key={option.key} option={option} onPick={picked => void add(picked)} />
              ))}
            </div>
          </section>
        );
      })}

      <a class="option-tile is-suggest" href={SUGGEST_INTEGRATION_ADDRESS} target="_blank" rel="noreferrer">
        <BrandMark brand={SUGGEST_BRAND} size={36} />
        <span class="option-words">
          <span class="option-name">{found.length === 0 ? `No "${search.trim()}" yet: ask for it` : 'Something else?'}</span>
          <span class="option-lead">Tell us which tool to connect next, or build it: the extension is open source.</span>
        </span>
        <Lightbulb size={16} strokeWidth={2} class="option-key" aria-hidden="true" />
      </a>
    </div>
  );
}
