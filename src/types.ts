export type EmailCategory =
  | 'Exam'
  | 'Assignment'
  | 'Schedule'
  | 'Placement'
  | 'Event'
  | 'Scholarship'
  | 'Admin'
  | 'Newsletter';

export type EmailUrgency = 'High' | 'Normal' | 'Low';

export interface EmailAttachment {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
}

export interface EmailMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  senderName: string;
  senderEmail: string;
  date: string;
  timestamp: number;
  snippet: string;
  bodyText: string;
  bodyHtml: string;
  isUnread: boolean;
  labelIds: string[];
  attachments: EmailAttachment[];
}

export interface ActionItem {
  text: string;
  dueDate: string | null;
}

export interface ExtractedDeadline {
  title: string;
  isoDate: string | null;
  displayDate: string;
  location: string | null;
}

export interface ExtractedLink {
  label: string;
  url: string;
}

export interface EmailSummary {
  id: string;
  tldr: string;
  summary: string;
  category: EmailCategory;
  urgency: EmailUrgency;
  urgencyReason: string;
  isNoise: boolean;
  keyPoints: string[];
  actionItems: ActionItem[];
  deadlines: ExtractedDeadline[];
  links: ExtractedLink[];
  summarizedAt: number;
}

export interface DailyDigestBrief {
  headline: string;
  overview: string;
  topPriorities: string[];
  scheduleChanges: string[];
  generatedAt: number;
  emailCount: number;
  dateWindow: DigestWindow;
}

export type DigestWindow = 'today' | '3d' | '7d' | 'unread' | 'all';

export type ActiveTab = 'digest' | 'deadlines' | 'saved' | 'settings';

export interface AppPreferences {
  digestWindow: DigestWindow;
  priorityKeywords: string[];
  gmailQueryFilter: string;
  hideNoiseByDefault: boolean;
  theme: 'light' | 'dark';
}

export interface AggregatedDeadline extends ExtractedDeadline {
  uid: string;
  emailId: string;
  emailSubject: string;
  senderName: string;
  category: EmailCategory;
  urgency: EmailUrgency;
}
