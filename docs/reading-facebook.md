# How the extension reads Facebook's page

Facebook changes its page often, and it looks different in dark mode, in other languages and in narrow windows.
So the page-reading code (`src/facebook/`) follows three rules.

1. **Never rely on class names or styles.** Facebook's classes (`x1y1aw1k`…) are regenerated with every release.
   Nothing in `src/facebook/` mentions one, and nothing looks at colors or sizes.
2. **Rely on meaning.** What screen readers are told changes rarely: a request is an `article`, buttons are
   `role="button"` with a label, the person is a link to `/user/<id>`, the answers are a list.
3. **Have a second way.** Each step has a fallback that needs less of the page to stay the same.

| Step | First way | Fallback |
| --- | --- | --- |
| Is this the member requests page? (`page-info.ts`) | The address: `/groups/<group>/member-requests` and the names Facebook used before | none: on any other page the extension does nothing, on purpose (pending posts also have Approve buttons) |
| Find each request (`request-cards.ts`) | Every `[role="article"]` that names a person and has Approve and Decline | Start at each Approve button and climb to the biggest box that holds only that button |
| Find Approve and Decline (`action-buttons.ts`) | The words on the buttons, in the languages listed in `action-words.ts` | Their order: Approve is the first worded button, Decline the second |
| Read the answers (`read-request.ts`) | One `<li>` per question: the first piece of text is the question, the rest the answer | Any text that ends in a question mark is a question, the text after it its answer |
| Confirm an approval (`press-button.ts`) | The pressed button leaves the page | none: if it stays, the run stops and says so |

What the extension draws itself (the banner, each card's button) lives in shadow roots, so Facebook's styles cannot
change it and a redesign cannot hide it.

## When Facebook changes and something breaks

1. Open the Member requests page, right-click a request and choose **Inspect**.
2. Work out which step of the table no longer holds.
3. Add the new layout to `test/fixtures/` as a new file. **Replace every name, email address, id, answer and
   group by hand with made-up ones, blank the class names and empty the pictures.** Never commit a page as saved
   from Facebook: it holds real people's details.
4. Add a test for it in `test/facebook/reading-the-page.test.ts`, make it pass, and keep the old layouts passing
   (Facebook rolls changes out slowly, so both are live for weeks).
