import { grade as base } from '../holdout/score.mjs';
export { report } from '../holdout/score.mjs';

export function grade(label,trip,reply,places,previous) {
  if (label.ref==='first') label={...label,ref:previous[0] ?? -1};
  return base(label,trip,reply,places,previous);
}
