// Canon shape used by the Phase 4 spikes.
// Book order, USFM codes, chapter counts and per-book verse totals follow the common
// English (KJV-style) versification. Per-chapter counts are NOT real except the pinned
// chapters below: the rest are spread synthetically so each book keeps its real total.
// Nothing here is Scripture text.

export const CANON = [
  // usfm, name, chapters, verses, testament
  ['GEN', 'Genesis', 50, 1533, 'OT'], ['EXO', 'Exodus', 40, 1213, 'OT'],
  ['LEV', 'Leviticus', 27, 859, 'OT'], ['NUM', 'Numbers', 36, 1288, 'OT'],
  ['DEU', 'Deuteronomy', 34, 959, 'OT'], ['JOS', 'Joshua', 24, 658, 'OT'],
  ['JDG', 'Judges', 21, 618, 'OT'], ['RUT', 'Ruth', 4, 85, 'OT'],
  ['1SA', '1 Samuel', 31, 810, 'OT'], ['2SA', '2 Samuel', 24, 695, 'OT'],
  ['1KI', '1 Kings', 22, 816, 'OT'], ['2KI', '2 Kings', 25, 719, 'OT'],
  ['1CH', '1 Chronicles', 29, 942, 'OT'], ['2CH', '2 Chronicles', 36, 822, 'OT'],
  ['EZR', 'Ezra', 10, 280, 'OT'], ['NEH', 'Nehemiah', 13, 406, 'OT'],
  ['EST', 'Esther', 10, 167, 'OT'], ['JOB', 'Job', 42, 1070, 'OT'],
  ['PSA', 'Psalms', 150, 2461, 'OT'], ['PRO', 'Proverbs', 31, 915, 'OT'],
  ['ECC', 'Ecclesiastes', 12, 222, 'OT'], ['SNG', 'Song of Songs', 8, 117, 'OT'],
  ['ISA', 'Isaiah', 66, 1292, 'OT'], ['JER', 'Jeremiah', 52, 1364, 'OT'],
  ['LAM', 'Lamentations', 5, 154, 'OT'], ['EZK', 'Ezekiel', 48, 1273, 'OT'],
  ['DAN', 'Daniel', 12, 357, 'OT'], ['HOS', 'Hosea', 14, 197, 'OT'],
  ['JOL', 'Joel', 3, 73, 'OT'], ['AMO', 'Amos', 9, 146, 'OT'],
  ['OBA', 'Obadiah', 1, 21, 'OT'], ['JON', 'Jonah', 4, 48, 'OT'],
  ['MIC', 'Micah', 7, 105, 'OT'], ['NAM', 'Nahum', 3, 47, 'OT'],
  ['HAB', 'Habakkuk', 3, 56, 'OT'], ['ZEP', 'Zephaniah', 3, 53, 'OT'],
  ['HAG', 'Haggai', 2, 38, 'OT'], ['ZEC', 'Zechariah', 14, 211, 'OT'],
  ['MAL', 'Malachi', 4, 55, 'OT'],
  ['MAT', 'Matthew', 28, 1071, 'NT'], ['MRK', 'Mark', 16, 678, 'NT'],
  ['LUK', 'Luke', 24, 1151, 'NT'], ['JHN', 'John', 21, 879, 'NT'],
  ['ACT', 'Acts', 28, 1007, 'NT'], ['ROM', 'Romans', 16, 433, 'NT'],
  ['1CO', '1 Corinthians', 16, 437, 'NT'], ['2CO', '2 Corinthians', 13, 257, 'NT'],
  ['GAL', 'Galatians', 6, 149, 'NT'], ['EPH', 'Ephesians', 6, 155, 'NT'],
  ['PHP', 'Philippians', 4, 104, 'NT'], ['COL', 'Colossians', 4, 95, 'NT'],
  ['1TH', '1 Thessalonians', 5, 89, 'NT'], ['2TH', '2 Thessalonians', 3, 47, 'NT'],
  ['1TI', '1 Timothy', 6, 113, 'NT'], ['2TI', '2 Timothy', 4, 83, 'NT'],
  ['TIT', 'Titus', 3, 46, 'NT'], ['PHM', 'Philemon', 1, 25, 'NT'],
  ['HEB', 'Hebrews', 13, 303, 'NT'], ['JAS', 'James', 5, 108, 'NT'],
  ['1PE', '1 Peter', 5, 105, 'NT'], ['2PE', '2 Peter', 3, 61, 'NT'],
  ['1JN', '1 John', 5, 105, 'NT'], ['2JN', '2 John', 1, 13, 'NT'],
  ['3JN', '3 John', 1, 14, 'NT'], ['JUD', 'Jude', 1, 25, 'NT'],
  ['REV', 'Revelation', 22, 404, 'NT'],
];

// Chapters whose verse counts are pinned because tests or spot checks depend on them.
export const PINS = {
  'GEN.1': 31, 'PSA.23': 6, 'PSA.24': 10, 'PSA.117': 2, 'PSA.119': 176, 'PSA.1': 6,
  'EST.8': 17, 'ISA.40': 31, 'NEH.7': 73,
  'MAT.5': 48, 'MAT.7': 29, 'MAT.17': 27, 'MAT.18': 35, 'MAT.23': 39,
  'MRK.5': 43, 'MRK.7': 37, 'MRK.9': 50, 'MRK.11': 33, 'MRK.15': 47,
  'LUK.17': 37, 'LUK.23': 56, 'JHN.3': 36, 'JHN.5': 47, 'JHN.21': 25,
  'ACT.8': 40, 'ACT.15': 41, 'ACT.24': 27, 'ACT.28': 31, 'ROM.16': 27,
  '1TH.5': 28, 'REV.22': 21, 'JUD.1': 25, '3JN.1': 14, 'PHM.1': 25, '1JN.1': 10,
  'SNG.2': 17, 'ROM.8': 39, 'RUT.1': 22,
};

// Verses that many critical-text translations omit (used for the synthetic pack TSTA).
export const OMITTED_IN_A = [
  'MAT.17.21', 'MAT.18.11', 'MAT.23.14', 'MRK.7.16', 'MRK.9.44', 'MRK.9.46', 'MRK.11.26',
  'MRK.15.28', 'LUK.17.36', 'LUK.23.17', 'JHN.5.4', 'ACT.8.37', 'ACT.15.34', 'ACT.24.7',
  'ACT.28.29', 'ROM.16.24',
];

export const POETIC = new Set(['JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'LAM']);
export const SINGLE_CHAPTER = new Set(['OBA', 'PHM', '2JN', '3JN', 'JUD']);
