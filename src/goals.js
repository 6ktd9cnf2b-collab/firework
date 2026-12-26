export const goals = [
  { name: 'Gleichklang', goal: 'Öffne drei Blüten innerhalb von 0,25 Sekunden.', budget: 5 },
  { name: 'Farbenmeer', goal: 'Zeige alle sechs Effektfamilien.', budget: 8 },
  { name: 'Domino', goal: 'Beschädige sechs verschiedene Objekte am Hafen.', budget: 2 },
];

const families = new Map([
  ['willow', 'Weide'], ['sphere', 'Kugel'], ['ring', 'Ring'],
  ['spiral', 'Spirale'], ['comet', 'Kometenschwarm'], ['cascade', 'mehrstufige Blüte'],
]);

export function attempt(index) {
  if (!Number.isInteger(index) || !goals[index]) throw new RangeError('Unbekannte Herausforderung');
  const { budget } = goals[index];
  const target = index === 0 ? 3 : 6;
  const unit = ['Blüten', 'Familien', 'Objekte'][index];
  const seen = new Set(), shown = new Set(), recent = [];
  let used = 0, score = 0;

  return {
    reserve(n) {
      if (!Number.isInteger(n) || n < 1 || used + n > budget || score === target) return false;
      used += n;
      return true;
    },
    burst(rocket, tick) {
      if (index === 2 || score === target || seen.size >= used || rocket.id == null || seen.has(rocket.id)) return;
      seen.add(rocket.id);
      if (index === 0) {
        // At 120 Hz, include both ends of a 30-tick interval. Keep the best run.
        recent.push(tick);
        while (tick - recent[0] > 30) recent.shift();
        score = Math.max(score, recent.length);
      } else {
        const shape = rocket.variant.shape;
        if (families.has(shape)) shown.add(shape);
        score = shown.size;
      }
    },
    impact({ id }) {
      if (index !== 2 || !used || score === target || id == null) return;
      seen.add(id);
      score = seen.size;
    },
    get won() { return score === target; },
    get used() { return used; },
    get progress() { return score + ' / ' + target + ' ' + unit; },
    get summary() {
      if (this.won) return [
        'Drei Blüten haben sich innerhalb einer Viertelsekunde geöffnet.',
        'Du hast alle sechs Effektfamilien gezeigt.',
        'Sechs verschiedene Objekte haben auf dein Feuerwerk reagiert.',
      ][index];
      if (index === 0) return this.progress + ' in 0,25 s. Zünde dieselbe Rakete dreimal schnell hintereinander.';
      if (index === 1) {
        const missing = [...families].filter(([shape]) => !shown.has(shape)).map(([, name]) => name);
        const hint = missing.length === 1 ? 'Dir fehlt noch die Familie „' + missing[0] + '“.'
          : 'Noch offen sind ' + missing.join(', ') + '.';
        return hint + ' Wähle im Raketenmenü eine andere Form.';
      }
      return this.progress + '. Ziele mit einer großen Blüte auf die Fassade. Auch Treffer durch Trümmer zählen.';
    },
  };
}
