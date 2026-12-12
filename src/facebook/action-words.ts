// The words Facebook writes on a member request's two buttons, in the languages people most often run Facebook in.
// A button is recognized by these words first and by its position on the card second (see action-buttons.ts), so a
// language missing here still works. Adding a language is a one-line pull request.

/** Every entry is lower case. A button's label is matched when it starts with, ends with or equals one of them. */
export const APPROVE_WORDS: readonly string[] = [
  'approve', // English
  'aprobar', // Spanish
  'aprovar', // Portuguese
  'approuver', // French
  'genehmigen', // German
  'bestätigen',
  'approva', // Italian
  'goedkeuren', // Dutch
  'godkänn', // Swedish
  'godkend', // Danish
  'godkjenn', // Norwegian
  'hyväksy', // Finnish
  'zatwierdź', // Polish
  'schválit', // Czech
  'jóváhagyás', // Hungarian
  'aprobă', // Romanian
  'одобрить', // Russian
  'схвалити', // Ukrainian
  'onayla', // Turkish
  'έγκριση', // Greek
  'موافقة', // Arabic
  'تأیید', // Persian
  'אישור', // Hebrew
  'स्वीकृत', // Hindi
  'অনুমোদন', // Bengali
  'setujui', // Indonesian
  'luluskan', // Malay
  'aprubahan', // Filipino
  'phê duyệt', // Vietnamese
  'อนุมัติ', // Thai
  '批准', // Chinese
  '承認', // Japanese
  '승인' // Korean
];

export const DECLINE_WORDS: readonly string[] = [
  'decline', // English
  'rechazar', // Spanish
  'recusar', // Portuguese
  'refuser', // French
  'ablehnen', // German
  'rifiuta', // Italian
  'afwijzen', // Dutch
  'avvisa', // Swedish
  'afvis', // Danish
  'avslå', // Norwegian
  'hylkää', // Finnish
  'odrzuć', // Polish
  'odmítnout', // Czech
  'elutasítás', // Hungarian
  'respinge', // Romanian
  'отклонить', // Russian
  'відхилити', // Ukrainian
  'reddet', // Turkish
  'απόρριψη', // Greek
  'رفض', // Arabic
  'رد کردن', // Persian
  'דחייה', // Hebrew
  'अस्वीकार', // Hindi
  'প্রত্যাখ্যান', // Bengali
  'tolak', // Indonesian and Malay
  'tanggihan', // Filipino
  'từ chối', // Vietnamese
  'ปฏิเสธ', // Thai
  '拒绝', // Chinese (simplified)
  '拒絕', // Chinese (traditional)
  '拒否', // Japanese
  '거절' // Korean
];

/** Whether a button's label says one of the given words ("Approve", "Approve Jordan Sample", "Jordan Sample genehmigen"). */
export function labelSaysOneOf(label: string, words: readonly string[]): boolean {
  const lowerCaseLabel = label.trim().toLowerCase();
  if (lowerCaseLabel.length === 0) {
    return false;
  }
  return words.some(word => {
    const isTheWholeLabel = lowerCaseLabel === word;
    const startsWithWord = lowerCaseLabel.startsWith(`${word} `);
    const endsWithWord = lowerCaseLabel.endsWith(` ${word}`);
    // Chinese, Japanese, Korean and Thai write no spaces between the word and the name.
    const writesWithoutSpaces = /[^\u0000-ɏ]/.test(word) && (lowerCaseLabel.startsWith(word) || lowerCaseLabel.endsWith(word));
    return isTheWholeLabel || startsWithWord || endsWithWord || writesWithoutSpaces;
  });
}
