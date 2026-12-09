export const ITEM_CATEGORIES = [
  'Phones',
  'Wallets',
  'ID Cards',
  'Earbuds',
  'Watches',
  'Keys',
  'Books',
  'Bags',
  'Other',
];

export const CAMPUS_LOCATIONS = [
  'Main Library',
  'Lecture Hall Complex',
  'Student Center',
  'Central Cafeteria',
  'Engineering Block',
  'Computer Lab',
  'Sports Complex',
  'Hostel Area',
  'Campus Parking',
  'Other Campus Area',
];

export const AGENT_ROSTER = [
  {
    id: 'intake',
    name: 'Agent 1 — Intake & Classification',
    shortName: 'Intake Agent',
    role: 'Parses descriptions, runs Gemini Vision attribute extraction, and detects missing details.',
    badgeColor: 'indigo',
  },
  {
    id: 'matching',
    name: 'Agent 2 — Intelligent Matching',
    shortName: 'Matching Agent',
    role: 'Searches Firestore lost & found items, compares text + image features, and explains confidence.',
    badgeColor: 'cyan',
  },
  {
    id: 'verification',
    name: 'Agent 3 — Ownership Verification',
    shortName: 'Verification Agent',
    role: 'Creates safe ownership challenges from private clues without leaking identifying secrets.',
    badgeColor: 'amber',
  },
  {
    id: 'recovery',
    name: 'Agent 4 — Notification & Recovery',
    shortName: 'Recovery Agent',
    role: 'Sends alerts, tracks handoff milestones, and requires human approval before sharing contact details.',
    badgeColor: 'emerald',
  },
];

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
