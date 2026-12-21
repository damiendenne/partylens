export const ACCOUNT_PLANS = [
  { value: 'DEMO', label: 'Gratuit · Essai (0 €)' },
  { value: 'UNIQUE', label: 'Standard · 9,99 € / soirée' },
  { value: 'PRO', label: 'Pro · 24,99 € / événement' },
  { value: 'VIP GOLD', label: 'Unique · accès complet permanent (gratuit)' },
];

const planLabels = new Map(ACCOUNT_PLANS.map(({ value, label }) => [value, label]));

export function accountPlanLabel(value) {
  const plan = String(value || '').trim().toUpperCase();
  if (!plan || plan === 'BRONZE') return ACCOUNT_PLANS[0].label;
  return planLabels.get(plan) || value;
}
