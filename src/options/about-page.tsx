// Help, privacy in plain words, and where the code lives.
import type { JSX } from 'preact';
import { Bug, Code, ExternalLink, Hammer, LifeBuoy, Lightbulb, Lock, Route } from 'lucide-preact';
import { Card, PageHeader } from './controls';
import { IconTile } from './icons';
import { ADD_DESTINATION_GUIDE_ADDRESS, PRIVACY_ADDRESS, REPORT_PROBLEM_ADDRESS, SOURCE_CODE_ADDRESS, SUGGEST_INTEGRATION_ADDRESS, TOOL_PAGE_ADDRESS } from './links';

export function AboutPage(): JSX.Element {
  const version = chrome.runtime.getManifest().version;

  return (
    <div class="page">
      <PageHeader picture={<IconTile icon={LifeBuoy} size={48} />} title="Help" lead={`FB Group Intake ${version}: free and open source, by Legalfina.`} />

      <div class="help-grid">
        <Card title="How it works" icon={Route}>
          <ol class="steps">
            <li>Open your group's member requests on Facebook. The group shows up here by itself.</li>
            <li>Choose what to save, and add a place to save it: a sheet, an email list, a CRM, a chat.</li>
            <li>
              On Facebook, press <strong>Save &amp; approve</strong> on a person, or <strong>Save &amp; approve all</strong> in the banner.
            </li>
          </ol>
          <p class="hint">Each person is saved first and approved only if every place took them. If anything fails, approving stops and says why.</p>
        </Card>

        <Card title="Your members' privacy" icon={Lock}>
          <ul class="plain-list">
            <li>Your setup and history stay in this browser.</li>
            <li>Answers go only to the places you set up, only when you approve.</li>
            <li>Nothing is ever sent to Legalfina.</li>
            <li>No ads, no analytics, no tracking.</li>
          </ul>
          <a class="link-button" href={PRIVACY_ADDRESS} target="_blank" rel="noreferrer">
            The full privacy policy
            <ExternalLink size={14} strokeWidth={2.25} aria-hidden="true" />
          </a>
        </Card>
      </div>

      <Card title="Free and open source" icon={Code}>
        <p>
          Made by{' '}
          <a href={TOOL_PAGE_ADDRESS} target="_blank" rel="noreferrer">
            Legalfina
          </a>{' '}
          and free for everyone. All of its code is public, so anyone can check what it does with their members' answers, or change it.
        </p>
        <div class="link-row">
          <a class="button is-primary" href={SUGGEST_INTEGRATION_ADDRESS} target="_blank" rel="noreferrer">
            <Lightbulb size={16} strokeWidth={2.25} aria-hidden="true" />
            Suggest an integration
          </a>
          <a class="button is-quiet" href={SOURCE_CODE_ADDRESS} target="_blank" rel="noreferrer">
            <Code size={16} strokeWidth={2.25} aria-hidden="true" />
            The code on GitHub
          </a>
          <a class="button is-quiet" href={ADD_DESTINATION_GUIDE_ADDRESS} target="_blank" rel="noreferrer">
            <Hammer size={16} strokeWidth={2.25} aria-hidden="true" />
            Build an integration
          </a>
          <a class="button is-quiet" href={REPORT_PROBLEM_ADDRESS} target="_blank" rel="noreferrer">
            <Bug size={16} strokeWidth={2.25} aria-hidden="true" />
            Report a problem
          </a>
        </div>
        <p class="hint">Not affiliated with or endorsed by Meta. Facebook is a trademark of Meta Platforms, Inc.</p>
      </Card>
    </div>
  );
}
