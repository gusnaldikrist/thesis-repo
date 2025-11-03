const definitions = [
  { type: 'COVER', label: 'Cover', required: true, maxSize: 5 * 1024 * 1024, sequence: 1 },
  { type: 'CHAPTER_1', label: 'Chapter 1 (Introduction)', required: true, maxSize: 10 * 1024 * 1024, sequence: 2 },
  { type: 'CHAPTER_2', label: 'Chapter 2 (Literature Review)', required: true, maxSize: 10 * 1024 * 1024, sequence: 3 },
  { type: 'CHAPTER_3', label: 'Chapter 3 (Methodology)', required: true, maxSize: 10 * 1024 * 1024, sequence: 4 },
  { type: 'CHAPTER_4', label: 'Chapter 4 (Results & Discussion)', required: true, maxSize: 10 * 1024 * 1024, sequence: 5 },
  { type: 'CHAPTER_5', label: 'Chapter 5 (Conclusion)', required: true, maxSize: 10 * 1024 * 1024, sequence: 6 },
  { type: 'BIBLIOGRAPHY', label: 'Bibliography (Daftar Pustaka)', required: true, maxSize: 5 * 1024 * 1024, sequence: 7 },
  { type: 'APPENDIX', label: 'Appendix (Lampiran)', required: false, maxSize: 20 * 1024 * 1024, sequence: 8 },
  { type: 'OTHER', label: 'Other Supporting Documents', required: false, maxSize: 10 * 1024 * 1024, sequence: 9 }
];

export const THESIS_FILE_DEFINITIONS = Object.freeze(definitions.map((definition) => ({ ...definition })));

export const THESIS_FILE_DEFINITION_MAP = THESIS_FILE_DEFINITIONS.reduce((accumulator, definition) => {
  accumulator[definition.type] = definition;
  return accumulator;
}, {});

export const getThesisFileDefinition = (type) => THESIS_FILE_DEFINITION_MAP[type] || null;

export const MAX_FILE_SIZE = 50 * 1024 * 1024;
export const MAX_TOTAL_UPLOAD_SIZE = 200 * 1024 * 1024;
export const ALLOWED_MIME_TYPES = Object.freeze(['application/pdf']);

export const isSupportedMimeType = (mimeType) => ALLOWED_MIME_TYPES.includes(mimeType);

export default {
  THESIS_FILE_DEFINITIONS,
  THESIS_FILE_DEFINITION_MAP,
  getThesisFileDefinition,
  MAX_FILE_SIZE,
  MAX_TOTAL_UPLOAD_SIZE,
  ALLOWED_MIME_TYPES,
  isSupportedMimeType
};
