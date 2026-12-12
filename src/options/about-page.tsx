// Help, privacy in plain words, and where the code lives.
import type { JSX } from 'preact';
import { changeSettings, DEFAULT_HELPER_SITE } from '../shared/storage';
import type { Settings } from '../shared/types';
import { Field, TextBox } from './controls';
import { ADD_DESTINATION_GUIDE_ADDRESS, PRIVACY_ADDRESS, REPORT_PROBLEM_ADDRESS, SOURCE_CODE_ADDRESS, SUGGEST_INTEGRATION_ADDRESS, TOOL_PAGE_ADDRESS } from './links';

export function AboutPage({ settings }: { settings: Settings }): JSX.Element {
  const version = chrome.runtime.getManifest().version;

  return (
    <div class="page">
      <header class="page-head">
        <div class="page-title">
          <h1>Help and open source</h1>
        </div>
      </header>

      <section class="step">
        <h2>How it works</h2>
        <ol class="steps">
          <li>Open your Facebook group's member requests page. The group shows up in this page's sidebar by itself.</li>
          <li>Choose what to save and where: a Google Sheet, a Legalfina email list, or any web address.</li>
          <li>
            Back on Facebook, press <strong>Save &amp; approve</strong> on one person, or <strong>Save &amp; approve all</strong> in the banner
            at the bottom of the page.
          </li>
        </ol>
        <p>
          Each person is saved first and approved only if every destination took them. If anything fails, approving stops and the banner
          says why.
        </p>
      </section>

      <section class="step">
        <h2>Your members' privacy</h2>
        <ul class="plain-list">
          <li>Your setup and the history of saved people are kept in this browser only.</li>
          <li>A person's answers are sent only to the destinations you set up, and only when you approve them.</li>
          <li>
            Nothing is sent to Legalfina, with two exceptions you choose yourself: a Legalfina email list, and a Google Sheet connected with
            "Share a link" (each row passes through a helper that keeps nothing).
          </li>
          <li>There are no ads, no analytics and no tracking in this extension.</li>
        </ul>
        <p>
          <a href={PRIVACY_ADDRESS} target="_blank" rel="noreferrer">
            Read the full privacy policy
          </a>
        </p>
      </section>

      <section class="step">
        <h2>Free and open source</h2>
        <p>
          The Facebook Group Intake Tool is made by <a href={TOOL_PAGE_ADDRESS} target="_blank" rel="noreferrer">Legalfina</a> and is free for
          everyone. All of its code is public, so anyone can check what it does with their members' answers, or change it.
        </p>
        <div class="link-row">
          <a class="button is-primary" href={SUGGEST_INTEGRATION_ADDRESS} target="_blank" rel="noreferrer">
            Suggest an integration
          </a>
          <a class="button is-quiet" href={SOURCE_CODE_ADDRESS} target="_blank" rel="noreferrer">
            See the code on GitHub
          </a>
          <a class="button is-quiet" href={ADD_DESTINATION_GUIDE_ADDRESS} target="_blank" rel="noreferrer">
            Build an integration yourself
          </a>
          <a class="button is-quiet" href={REPORT_PROBLEM_ADDRESS} target="_blank" rel="noreferrer">
            Report a problem
          </a>
        </div>
        <p class="hint">Version {version}. Not affiliated with or endorsed by Meta. Facebook is a trademark of Meta Platforms, Inc.</p>
      </section>

      <section class="step">
        <h2>For developers</h2>
        <Field
          label="Helper site"
          hint={`Where the Google Sheets helpers are hosted. Leave it as ${DEFAULT_HELPER_SITE} unless you run Legalfina's site yourself.`}
        >
          <TextBox
            value={settings.helperSiteAddress}
            kind="url"
            isWide
            onChange={address => void changeSettings(stored => (stored.helperSiteAddress = address.trim() || DEFAULT_HELPER_SITE))}
          />
        </Field>
      </section>
    </div>
  );
}
