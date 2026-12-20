import type { AggregatedDeadline, ExtractedDeadline } from '../types';

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsDatePart(isoDate: string): { dtStart: string; dtEnd: string; isAllDay: boolean } | null {
  const trimmed = isoDate.trim();
  const dateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    const startDate = new Date(Number(y), Number(m) - 1, Number(d));
    const endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      isAllDay: true,
      dtStart: `${y}${m}${d}`,
      dtEnd: `${endDate.getFullYear()}${pad(endDate.getMonth() + 1)}${pad(endDate.getDate())}`,
    };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;

  const toUtcStamp = (dt: Date) =>
    dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const end = new Date(parsed.getTime() + 60 * 60 * 1000);
  return {
    isAllDay: false,
    dtStart: toUtcStamp(parsed),
    dtEnd: toUtcStamp(end),
  };
}

function buildVEvent(deadline: ExtractedDeadline, description: string, uidSeed: string): string | null {
  if (!deadline.isoDate) return null;
  const dateInfo = formatIcsDatePart(deadline.isoDate);
  if (!dateInfo) return null;

  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VEVENT',
    `UID:${uidSeed}@campusbrief`,
    `DTSTAMP:${dtStamp}`,
    dateInfo.isAllDay ? `DTSTART;VALUE=DATE:${dateInfo.dtStart}` : `DTSTART:${dateInfo.dtStart}`,
    dateInfo.isAllDay ? `DTEND;VALUE=DATE:${dateInfo.dtEnd}` : `DTEND:${dateInfo.dtEnd}`,
    `SUMMARY:${escapeIcsText(deadline.title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
  ];
  if (deadline.location) {
    lines.push(`LOCATION:${escapeIcsText(deadline.location)}`);
  }
  lines.push('END:VEVENT');
  return lines.join('\r\n');
}

function triggerDownload(icsContent: string, filename: string): void {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDeadlineIcs(
  deadline: ExtractedDeadline,
  emailSubject: string,
  senderName: string
): boolean {
  const event = buildVEvent(
    deadline,
    `From: ${senderName}\nSubject: ${emailSubject}\nDate noted: ${deadline.displayDate}`,
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  if (!event) return false;

  const calendar = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CampusBrief//College Mail Summarizer//EN',
    'CALSCALE:GREGORIAN',
    event,
    'END:VCALENDAR',
  ].join('\r\n');

  const safeSlug = deadline.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'deadline';
  triggerDownload(calendar, `${safeSlug}.ics`);
  return true;
}

export function downloadAllDeadlinesIcs(deadlines: AggregatedDeadline[]): number {
  const events = deadlines
    .map((d) =>
      buildVEvent(
        d,
        `From: ${d.senderName}\nSubject: ${d.emailSubject}\nCategory: ${d.category}`,
        d.uid.replace(/[^a-zA-Z0-9-]/g, '-')
      )
    )
    .filter((ev): ev is string => ev !== null);

  if (events.length === 0) return 0;

  const calendar = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CampusBrief//College Mail Summarizer//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  triggerDownload(calendar, 'campusbrief-deadlines.ics');
  return events.length;
}
