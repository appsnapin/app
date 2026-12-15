let counter = 0;

export function createId(prefix = 'id'): string {
  counter = (counter + 1) % 100000;
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${counter.toString(36)}_${rand}`;
}
