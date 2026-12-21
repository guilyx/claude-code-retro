/** Comparisons that make big numbers feel like something. */

const BOOKS: [string, number][] = [
  ['the entire Harry Potter series', 1_084_170],
  ['War and Peace', 587_287],
  ['The Lord of the Rings', 481_103],
  ['Moby-Dick', 206_052],
  ['The Hobbit', 95_356],
  ['Harry Potter and the Philosopher’s Stone', 76_944],
  ['The Great Gatsby', 47_094],
  ['The Little Prince', 15_943],
];

export function bookEquivalent(words: number): { book: string; times: number } {
  for (const [book, size] of BOOKS) {
    if (words >= size) return { book, times: Math.round((words / size) * 10) / 10 };
  }
  const [book, size] = BOOKS[BOOKS.length - 1];
  return { book, times: Math.round((words / size) * 100) / 100 };
}

const WATCHES: [string, number][] = [
  ['full seasons of The Office (US, all 9)', 73],
  ['Lord of the Rings extended-edition marathons', 11.4],
  ['transatlantic flights', 8],
  ['episodes of a 22-minute sitcom', 22 / 60],
];

export function hoursEquivalent(hours: number): { label: string; times: number }[] {
  return WATCHES.map(([label, h]) => ({ label, times: Math.round((hours / h) * 10) / 10 })).filter(
    (x) => x.times >= 1,
  );
}

const SPENDS: [string, string, number][] = [
  ['☕', 'oat-milk lattes', 5.5],
  ['🍕', 'large pizzas', 18],
  ['🎬', 'months of Netflix', 15.49],
  ['🥑', 'avocado toasts', 14],
  ['🧑‍💻', 'hours of a senior engineer', 120],
  ['🎧', 'pairs of fancy headphones', 400],
  ['✈️', 'weekend trips to Lisbon', 650],
  ['💻', 'MacBook Pros', 2499],
  ['🚗', 'used Honda Civics', 14000],
];

export function spendEquivalents(usd: number): { emoji: string; label: string; count: number }[] {
  const fits = SPENDS.map(([emoji, label, price]) => ({ emoji, label, count: Math.floor(usd / price) })).filter(
    (x) => x.count >= 1,
  );
  // one small, one medium, one big
  if (fits.length <= 3) return fits;
  return [fits[0], fits[Math.floor(fits.length / 2)], fits[fits.length - 1]];
}
