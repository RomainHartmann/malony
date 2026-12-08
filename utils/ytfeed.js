const CHANNEL_ID = /^[0-9a-zA-Z_-]{24}$/;
const VIDEO_ID = /^[0-9A-Za-z_-]{11}$/;
const VIDEO_URL = /^https:\/\/www\.youtube\.com\/(?:watch\?v=|shorts\/)([0-9A-Za-z_-]{11})$/;
const LINK = '<link rel="alternate" href="';

export const MAX_FEED_LENGTH = 1_000_000;

export const isChannelId = (value) => typeof value === 'string' && CHANNEL_ID.test(value);

const between = (text, open, close) => {
    const start = text.indexOf(open);
    if (start === -1) return null;
    const end = text.indexOf(close, start + open.length);
    return end === -1 ? null : text.slice(start + open.length, end);
};

// XML text of a channel feed, or null (invalid id, unknown channel, network error, timeout, oversized body).
export async function fetchFeed(channelId) {
    if (!isChannelId(channelId)) return null;
    try {
        const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
            redirect: 'error',
            signal: AbortSignal.timeout(10_000)
        });
        if (!response.ok) {
            await response.body?.cancel();
            return null;
        }
        const text = await response.text();
        return text.length > MAX_FEED_LENGTH ? null : text;
    } catch {
        return null;
    }
}

// Videos of a channel feed, newest first: [{ id, url }]. null when the text is not a feed.
// Not a general XML parser: it only reads the fixed layout of YouTube's Atom feed, in linear time.
export function parseFeed(xml) {
    if (typeof xml !== 'string' || xml.length > MAX_FEED_LENGTH || !xml.includes('<feed')) return null;
    const videos = [];
    let position = 0;
    for (;;) {
        const start = xml.indexOf('<entry>', position);
        const end = start === -1 ? -1 : xml.indexOf('</entry>', start);
        if (end === -1) break;
        position = end + '</entry>'.length;
        const entry = xml.slice(start, end);
        const id = between(entry, '<yt:videoId>', '</yt:videoId>');
        if (!id || !VIDEO_ID.test(id)) continue;
        const href = between(entry, LINK, '"');
        videos.push({ id, url: VIDEO_URL.exec(href ?? '')?.[1] === id ? href : `https://www.youtube.com/watch?v=${id}` });
    }
    return videos;
}
