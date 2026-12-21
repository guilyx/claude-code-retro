/**
 * Keyword-based topic tagging. Runs locally on titles + opening snippets.
 * Crude on purpose: cheap, private, and good enough to rank your top 5.
 */

export interface Topic {
  id: string;
  label: string;
  emoji: string;
  /** one word for "your year in 3 words" */
  word: string;
  /** era name: "The ___ Era" */
  era: string;
  color: string;
  keywords: string[];
}

export const TOPICS: Topic[] = [
  {
    id: 'code',
    label: 'Code & Debugging',
    emoji: '💻',
    word: 'Shipping',
    era: 'Stack Trace',
    color: '#D97757',
    keywords: [
      'code', 'bug', 'debug', 'error', 'function', 'python', 'javascript', 'typescript', 'react', 'api',
      'sql', 'deploy', 'docker', 'git', 'regex', 'css', 'html', 'rust', 'java', 'compile', 'stack trace',
      'undefined', 'script', 'refactor', 'unit test', 'npm', 'node', 'backend', 'frontend', 'database',
      'kubernetes', 'k8s', 'cors', 'endpoint', 'bash', 'linux', 'terminal', 'useeffect', 'component',
      'golang', 'swift', 'kotlin', 'c++', 'segfault', 'exception', 'lint', 'build', 'pipeline', 'ci',
      'migration', 'schema', 'query', 'server', 'aws', 'vercel', 'next.js', 'vite', 'webpack', 'json',
    ],
  },
  {
    id: 'hardware',
    label: 'Robots & Hardware',
    emoji: '🤖',
    word: 'Soldering',
    era: 'Robotics Rabbit Hole',
    color: '#5A8DEE',
    keywords: [
      'arduino', 'raspberry pi', 'robot', 'robotics', 'sensor', 'pcb', '3d print', 'esp32', 'servo',
      'motor', 'drone', 'ros', 'ros2', 'pid', 'microcontroller', 'firmware', 'lidar', 'kinematics',
      'soldering', 'circuit', 'voltage', 'stepper',
    ],
  },
  {
    id: 'data',
    label: 'Data & AI',
    emoji: '📊',
    word: 'Crunching',
    era: 'Spreadsheet',
    color: '#2C8C7A',
    keywords: [
      'data', 'dataset', 'pandas', 'machine learning', 'neural', 'regression', 'statistics', 'excel',
      'spreadsheet', 'chart', 'csv', 'analytics', 'llm', 'embedding', 'model training', 'fine-tune',
      'pytorch', 'tensorflow', 'dashboard', 'pivot table', 'vlookup', 'formula', 'prompt', 'rag',
    ],
  },
  {
    id: 'writing',
    label: 'Writing & Editing',
    emoji: '✍️',
    word: 'Wordsmithing',
    era: 'Rewrite This',
    color: '#8E6CEF',
    keywords: [
      'email', 'essay', 'rewrite', 'proofread', 'blog', 'post', 'article', 'draft', 'tone', 'summarize',
      'summary', 'edit', 'grammar', 'linkedin', 'newsletter', 'speech', 'toast', 'caption', 'tweet',
      'paragraph', 'wording', 'rephrase', 'letter', 'bio', 'headline', 'copy',
    ],
  },
  {
    id: 'career',
    label: 'Career & Job Hunt',
    emoji: '💼',
    word: 'Hustling',
    era: 'Job Hunt',
    color: '#C99A2E',
    keywords: [
      'resume', 'cv', 'interview', 'job', 'salary', 'negotiat', 'promotion', 'career', 'recruiter',
      'offer', 'manager', 'boss', 'performance review', 'cover letter', 'quit', 'hiring', 'coworker',
      'raise', 'portfolio', 'layoff',
    ],
  },
  {
    id: 'business',
    label: 'Startups & Business',
    emoji: '🚀',
    word: 'Pitching',
    era: 'Founder Mode',
    color: '#E0694F',
    keywords: [
      'startup', 'pitch', 'investor', 'marketing', 'strategy', 'pricing', 'customer', 'saas', 'revenue',
      'go-to-market', 'branding', 'competitor', 'business plan', 'fundraising', 'okr', 'roadmap',
      'growth', 'sales', 'b2b', 'mvp', 'landing page', 'seo',
    ],
  },
  {
    id: 'learning',
    label: 'Learning & School',
    emoji: '🎓',
    word: 'Studying',
    era: 'Exam Cram',
    color: '#3E7CB1',
    keywords: [
      'explain', 'homework', 'exam', 'study', 'course', 'lecture', 'math', 'physics', 'chemistry',
      'history', 'eli5', 'quiz', 'theorem', 'calculus', 'biology', 'essay question', 'thesis',
      'university', 'learn', 'flashcard', 'proof', 'equation',
    ],
  },
  {
    id: 'health',
    label: 'Health & Fitness',
    emoji: '💪',
    word: 'Gains',
    era: 'New Year, New Me',
    color: '#4FAF6A',
    keywords: [
      'workout', 'gym', 'diet', 'protein', 'calorie', 'sleep', 'symptom', 'doctor', 'pain', 'running',
      'marathon', 'injury', 'meditation', 'mental health', 'anxiety', 'stretch', 'knee', 'back pain',
      'vitamin', 'fasting', 'weight', 'cardio', 'yoga', 'sick', 'fever', 'headache',
    ],
  },
  {
    id: 'food',
    label: 'Food & Cooking',
    emoji: '🍳',
    word: 'Snacking',
    era: 'Sourdough',
    color: '#E8A33D',
    keywords: [
      'recipe', 'cook', 'bake', 'sourdough', 'dinner', 'meal', 'ingredient', 'oven', 'pasta', 'vegan',
      'kitchen', 'lunch', 'breakfast', 'eggs', 'chicken', 'rice', 'sauce', 'bread', 'cocktail', 'wine',
      'coffee', 'meal prep', 'air fryer',
    ],
  },
  {
    id: 'travel',
    label: 'Travel & Adventures',
    emoji: '✈️',
    word: 'Wandering',
    era: 'Out of Office',
    color: '#27A6C9',
    keywords: [
      'trip', 'travel', 'itinerary', 'flight', 'hotel', 'visa', 'vacation', 'holiday', 'packing',
      'airbnb', 'passport', 'road trip', 'tokyo', 'japan', 'paris', 'lisbon', 'italy', 'beach',
      'backpacking', 'airport', 'jet lag',
    ],
  },
  {
    id: 'money',
    label: 'Money & Finance',
    emoji: '💸',
    word: 'Budgeting',
    era: 'Spreadsheet Budget',
    color: '#3D9A50',
    keywords: [
      'budget', 'invest', 'stock', 'tax', 'mortgage', 'loan', 'crypto', 'savings', 'retirement', 'etf',
      'finance', 'rent', 'invoice', 'credit card', 'debt', 'bitcoin', '401k', 'pension', 'index fund',
    ],
  },
  {
    id: 'love',
    label: 'Love & Friends',
    emoji: '💌',
    word: 'Yearning',
    era: 'Situationship',
    color: '#E4577E',
    keywords: [
      'girlfriend', 'boyfriend', 'partner', 'wife', 'husband', 'first date', 'dating', 'breakup',
      'friend', 'wedding', 'gift', 'relationship', 'crush', 'text her', 'text him', 'anniversary',
      'valentine', 'apologize', 'roommate',
    ],
  },
  {
    id: 'home',
    label: 'Home & Plants',
    emoji: '🪴',
    word: 'Nesting',
    era: 'Nesting',
    color: '#6B8E3A',
    keywords: [
      'apartment', 'furniture', 'garden', 'plant', 'repair', 'ikea', 'paint', 'renovation', 'cleaning',
      'plumbing', 'faucet', 'leak', 'mold', 'monstera', 'landlord', 'moving', 'decor', 'diy',
    ],
  },
  {
    id: 'creative',
    label: 'Stories & Make-Believe',
    emoji: '🐉',
    word: 'Dreaming',
    era: 'Main Character',
    color: '#9B59B6',
    keywords: [
      'story', 'poem', 'novel', 'character', 'fiction', 'worldbuilding', 'lyrics', 'song', 'screenplay',
      'd&d', 'dnd', 'roleplay', 'fantasy', 'villain', 'plot', 'fanfic', 'haiku', 'limerick', 'chapter',
    ],
  },
  {
    id: 'design',
    label: 'Design & Art',
    emoji: '🎨',
    word: 'Kerning',
    era: 'Moodboard',
    color: '#E26DBB',
    keywords: [
      'design', 'logo', 'ui', 'ux', 'figma', 'color palette', 'font', 'typography', 'illustration',
      'brand', 'layout', 'mockup', 'wireframe', 'icon', 'poster', 'aesthetic',
    ],
  },
  {
    id: 'deep',
    label: 'Big Questions',
    emoji: '🌌',
    word: 'Overthinking',
    era: '3AM Philosophy',
    color: '#4B3FA8',
    keywords: [
      'meaning', 'philosophy', 'consciousness', 'existential', 'universe', 'god', 'ethics', 'free will',
      'simulation', 'purpose', 'life advice', 'death', 'happiness', 'stoic', 'morality', 'afterlife',
      'are we', 'why do we', 'what if',
    ],
  },
  {
    id: 'admin',
    label: 'Legal & Life Admin',
    emoji: '📜',
    word: 'Paperworking',
    era: 'Bureaucracy',
    color: '#7D6B5D',
    keywords: [
      'contract', 'legal', 'lawyer', 'lease', 'terms', 'gdpr', 'insurance', 'form', 'complaint',
      'refund', 'warranty', 'parking ticket', 'appeal', 'notice', 'deadline', 'paperwork',
    ],
  },
  {
    id: 'family',
    label: 'Family & Pets',
    emoji: '🐾',
    word: 'Parenting',
    era: 'Family Group Chat',
    color: '#D88C5A',
    keywords: [
      'kid', 'baby', 'toddler', 'parenting', 'son', 'daughter', 'mom', 'dad', 'dog', 'cat', 'puppy',
      'kitten', 'vet', 'pet', 'grandma', 'birthday party',
    ],
  },
  {
    id: 'fun',
    label: 'Games & Fun',
    emoji: '🎮',
    word: 'Playing',
    era: 'Side Quest',
    color: '#2BB3A3',
    keywords: [
      'game', 'gaming', 'minecraft', 'chess', 'puzzle', 'trivia', 'riddle', 'joke', 'meme', 'movie',
      'tv show', 'anime', 'book recommendation', 'playlist', 'guitar', 'piano', 'music', 'band',
    ],
  },
  {
    id: 'language',
    label: 'Languages',
    emoji: '🗣️',
    word: 'Translating',
    era: 'Duolingo Guilt',
    color: '#1F9BD1',
    keywords: [
      'translate', 'translation', 'french', 'spanish', 'german', 'japanese', 'italian', 'portuguese',
      'mandarin', 'korean', 'how do you say', 'conjugat', 'vocabulary', 'pronounce',
    ],
  },
  {
    id: 'shopping',
    label: 'Shopping & Gadgets',
    emoji: '🛍️',
    word: 'Cart-adding',
    era: 'Add to Cart',
    color: '#C25B8E',
    keywords: [
      'buy', 'best laptop', 'recommend', 'compare', 'headphones', 'iphone', 'macbook', 'review', 'deal',
      'black friday', 'worth it', 'which is better', 'camera', 'monitor', 'keyboard',
    ],
  },
];

export const OTHER_TOPIC: Topic = {
  id: 'other',
  label: 'Miscellaneous Chaos',
  emoji: '🌀',
  word: 'Wondering',
  era: 'Untitled',
  color: '#8A8178',
  keywords: [],
};

export const TOPIC_BY_ID: Record<string, Topic> = Object.fromEntries(
  [...TOPICS, OTHER_TOPIC].map((t) => [t.id, t]),
);

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const MATCHERS = TOPICS.map((t) => ({
  id: t.id,
  // prefix match for stems like "negotiat", whole words otherwise
  re: new RegExp(
    '(?:^|[^a-z0-9])(' +
      t.keywords.map((k) => escapeRe(k) + (k.length <= 4 ? '(?![a-z])' : '')).join('|') +
      ')',
    'gi',
  ),
}));

/**
 * Pick the most likely topic for a conversation.
 * Title words count 3x, snippet words 1x. Code sessions lean towards "code".
 */
export function classify(title: string, snippet = '', surface: 'chat' | 'code' = 'chat'): string {
  const scores: Record<string, number> = {};
  const add = (text: string, weight: number) => {
    if (!text) return;
    const lower = text.toLowerCase();
    for (const m of MATCHERS) {
      m.re.lastIndex = 0;
      let hits = 0;
      while (m.re.exec(lower)) hits++;
      if (hits) scores[m.id] = (scores[m.id] ?? 0) + hits * weight;
    }
  };
  add(title, 3);
  add(snippet.slice(0, 400), 1);
  if (surface === 'code') scores.code = (scores.code ?? 0) + 2.5;
  let best = 'other';
  let bestScore = 0;
  for (const [id, s] of Object.entries(scores)) {
    if (s > bestScore) {
      best = id;
      bestScore = s;
    }
  }
  return best;
}
