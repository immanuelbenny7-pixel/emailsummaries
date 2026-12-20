import type { DigestWindow, EmailAttachment, EmailMessage } from '../types';

export class AuthExpiredError extends Error {
  constructor(message = 'Your Gmail session expired. Please sign in again.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

interface GmailHeader {
  name: string;
  value: string;
}

interface GmailPart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: {
    size?: number;
    data?: string;
    attachmentId?: string;
  };
  parts?: GmailPart[];
}

interface GmailMessageResponse {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart;
}

function decodeBase64Url(encoded: string): string {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function decodeHtmlEntities(input: string): string {
  const map: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
  };
  return input
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (entity) => map[entity] ?? entity)
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function htmlToPlainText(html: string): string {
  if (!html) return '';
  const withoutScripts = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n');

  // Preserve anchor URLs so Gemini can extract real portal/form links
  const withLinks = withoutScripts.replace(
    /<a\s+[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_, url: string, text: string) => {
      const cleanLabel = text.replace(/<[^>]+>/g, '').trim();
      return cleanLabel && cleanLabel !== url ? `${cleanLabel} (${url})` : url;
    }
  );

  return decodeHtmlEntities(withLinks.replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();
}

function parseSender(rawFrom: string): { senderName: string; senderEmail: string } {
  const trimmed = rawFrom.trim();
  const match = trimmed.match(/^(?:"?([^"]*)"?\s*)?<([^>]+)>$/);
  if (match) {
    const email = match[2].trim();
    const name = match[1]?.trim() || email.split('@')[0];
    return { senderName: name, senderEmail: email };
  }
  if (trimmed.includes('@')) {
    return { senderName: trimmed.split('@')[0], senderEmail: trimmed };
  }
  return { senderName: trimmed || 'Unknown', senderEmail: '' };
}

function extractParts(part: GmailPart | undefined): {
  bodyText: string;
  bodyHtml: string;
  attachments: EmailAttachment[];
} {
  let plain = '';
  let html = '';
  const attachments: EmailAttachment[] = [];

  const walk = (node: GmailPart | undefined) => {
    if (!node) return;

    const mime = (node.mimeType || '').toLowerCase();
    const filename = node.filename?.trim() || '';

    if (filename && node.body?.attachmentId) {
      attachments.push({
        id: node.body.attachmentId,
        filename,
        mimeType: mime || 'application/octet-stream',
        size: node.body.size || 0,
      });
    } else if (mime === 'text/plain' && node.body?.data) {
      plain += (plain ? '\n' : '') + decodeBase64Url(node.body.data);
    } else if (mime === 'text/html' && node.body?.data) {
      html += (html ? '\n' : '') + decodeBase64Url(node.body.data);
    }

    if (Array.isArray(node.parts)) {
      for (const child of node.parts) {
        walk(child);
      }
    }
  };

  walk(part);

  const normalizedText = plain.trim() || htmlToPlainText(html);
  return {
    bodyText: normalizedText,
    bodyHtml: html,
    attachments,
  };
}

function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  const found = headers.find((h) => h.name.toLowerCase() === target);
  return found?.value ?? '';
}

export function buildGmailQuery(window: DigestWindow, customFilter: string): string {
  const parts: string[] = ['in:inbox'];

  if (window === 'today') {
    parts.push('newer_than:1d');
  } else if (window === '3d') {
    parts.push('newer_than:3d');
  } else if (window === '7d') {
    parts.push('newer_than:7d');
  } else if (window === 'unread') {
    parts.push('is:unread');
  }

  const trimmed = customFilter.trim();
  if (trimmed) {
    parts.push(`(${trimmed})`);
  }

  return parts.join(' ');
}

export async function fetchGmailMessages(
  accessToken: string,
  window: DigestWindow,
  customFilter: string,
  maxResults = 30
): Promise<EmailMessage[]> {
  const q = buildGmailQuery(window, customFilter);
  const listUrl = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  listUrl.searchParams.set('maxResults', String(Math.min(maxResults, 40)));
  if (q) {
    listUrl.searchParams.set('q', q);
  }

  const listRes = await fetch(listUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (listRes.status === 401) {
    throw new AuthExpiredError();
  }
  if (!listRes.ok) {
    const body = await listRes.json().catch(() => ({}));
    throw new Error(body?.error?.message || `Failed to fetch Gmail list (${listRes.status}).`);
  }

  const listData = (await listRes.json()) as { messages?: Array<{ id: string }> };
  const ids = (listData.messages ?? []).map((m) => m.id);
  if (ids.length === 0) {
    return [];
  }

  // Fetch details in small parallel chunks to avoid bursting rate limits
  const results: EmailMessage[] = [];
  const chunkSize = 8;

  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const fetched = await Promise.all(
      chunk.map(async (id): Promise<EmailMessage | null> => {
        const msgRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (msgRes.status === 401) {
          throw new AuthExpiredError();
        }
        if (!msgRes.ok) {
          return null;
        }
        const msg = (await msgRes.json()) as GmailMessageResponse;
        const headers = msg.payload?.headers;
        const subject = decodeHtmlEntities(getHeader(headers, 'Subject') || '(No subject)');
        const from = getHeader(headers, 'From') || 'Unknown sender';
        const { senderName, senderEmail } = parseSender(from);
        const dateHeader = getHeader(headers, 'Date');
        const timestamp = msg.internalDate ? Number(msg.internalDate) : Date.parse(dateHeader) || Date.now();
        const labelIds = msg.labelIds ?? [];
        const { bodyText, bodyHtml, attachments } = extractParts(msg.payload);

        return {
          id: msg.id,
          threadId: msg.threadId,
          subject,
          from,
          senderName,
          senderEmail,
          date: dateHeader || new Date(timestamp).toUTCString(),
          timestamp,
          snippet: decodeHtmlEntities(msg.snippet ?? ''),
          bodyText: bodyText || decodeHtmlEntities(msg.snippet ?? ''),
          bodyHtml,
          isUnread: labelIds.includes('UNREAD'),
          labelIds,
          attachments,
        };
      })
    );

    for (const item of fetched) {
      if (item) results.push(item);
    }
  }

  return results.sort((a, b) => b.timestamp - a.timestamp);
}
