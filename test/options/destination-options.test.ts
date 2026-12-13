// The "Add a destination" picker: every tool is offered once, each option makes a setup of its own kind, and the
// search finds tools by name, what they do, or their group.
import { describe, expect, it } from 'vitest';
import { destinationFor } from '../../src/destinations';
import { SERVICES } from '../../src/destinations/services';
import { PRESET_BRANDS } from '../../src/options/brands';
import { DESTINATION_OPTIONS, OPTION_GROUPS, optionsMatching } from '../../src/options/destination-options';

describe('the destination picker', () => {
  it('offers every service once, and every option in a group the picker shows', () => {
    const keys = DESTINATION_OPTIONS.map(option => option.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const id of Object.keys(SERVICES)) {
      expect(keys).toContain(`service:${id}`);
    }
    expect(DESTINATION_OPTIONS.every(option => OPTION_GROUPS.includes(option.group))).toBe(true);
  });

  it('offers every automation tool a web address can be set up for', () => {
    const keys = DESTINATION_OPTIONS.map(option => option.key);
    for (const preset of Object.keys(PRESET_BRANDS)) {
      expect(keys).toContain(`web:${preset}`);
    }
  });

  it("sets Task Plumber up like Make: a webhook address that gets each person's columns as JSON", () => {
    const [taskPlumber] = optionsMatching('plumber');
    const setup = taskPlumber?.make();
    expect(setup).toMatchObject({ kind: 'webAddress', preset: 'taskplumber', label: 'Task Plumber', method: 'POST', format: 'json' });
  });

  it('makes a fresh setup of a kind the extension can save to, every time', () => {
    for (const option of DESTINATION_OPTIONS) {
      const first = option.make();
      const second = option.make();
      expect(first.id).not.toBe(second.id);
      expect(destinationFor(first).kind).toBe(first.kind);
      expect(destinationFor(first).whatIsMissing(first)).not.toBeNull();
    }
  });

  it('finds tools by name, by what they do, and by group', () => {
    expect(optionsMatching('mailchimp').map(option => option.name)).toEqual(['Mailchimp']);
    expect(optionsMatching('message').every(option => option.group === 'Team chat')).toBe(true);
    expect(optionsMatching('crm').map(option => option.name)).toEqual(['HubSpot', 'HighLevel']);
    expect(optionsMatching('  ')).toHaveLength(DESTINATION_OPTIONS.length);
  });
});
