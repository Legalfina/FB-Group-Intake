// The build bundles the Google Apps Script file as text, so the options page can offer it with a Copy button.
declare module '*.gs' {
  const text: string;
  export default text;
}
