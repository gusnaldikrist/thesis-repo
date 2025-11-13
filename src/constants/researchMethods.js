export const RESEARCH_METHODS = [
  { value: 'QUALITATIVE', label: 'Kualitatif' },
  { value: 'QUANTITATIVE', label: 'Kuantitatif' },
  { value: 'MIX_METHOD', label: 'Mix-Method' },
  { value: 'SECONDARY_RESEARCH', label: 'Riset Sekunder' },
  { value: 'OTHER', label: 'Lainnya' }
];

export const RESEARCH_METHOD_LABELS = RESEARCH_METHODS.reduce((accumulator, method) => {
  accumulator[method.value] = method.label;
  return accumulator;
}, {});

export const RESEARCH_METHOD_VALUES = RESEARCH_METHODS.map((method) => method.value);

export const normalizeResearchMethod = (value) => {
  if (!value) return null;
  const cleaned = String(value).trim().toUpperCase();
  return RESEARCH_METHOD_VALUES.includes(cleaned) ? cleaned : null;
};

export const getResearchMethodLabel = (value) => RESEARCH_METHOD_LABELS[value] || null;
