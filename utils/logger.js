import { hex, bgHex, bold, gray } from './ansi.js';

function timestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} - ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function write(tag, BgTagColor, content, contentColor, error = false) {
    const ts = hex('#BFE7F0')(`[${timestamp()}]`);
    const label = bgHex(BgTagColor)(hex('#000000')(bold(`[${tag}]`)));
    if (error) {
        const text = content?.stack ? String(content.stack) : String(content);
        if (typeof content !== 'string' || text.includes('\n')) {
            console.log(`\n↓ ${label} ↓`);
            console.log(gray(text));
            console.log(`↑ ${label} ↑\n`);
        } else {
            process.stdout.write(`${ts} ${label} ${hex('#cccccc')(bold(text))}\n`);
        }
    } else {
        process.stdout.write(`${ts} ${label} ${contentColor ? hex(contentColor)(content) : content}\n`);
    }
}

export function client(content) { write('CLIENT', '#c39dfb', content, '#e5e6b4'); }
export function site(content) { write('SITE', '#4c9eac', content, '#cccccc'); }
export function node(content) { write('NODE', '#289e90', content, '#cccccc'); }
export function db(content) { write('DB', '#6f2aa3', content, '#cccccc'); }
export function error(content) { write('ERROR', '#f7d600', content, '#cccccc', true); }
export function info(content) { write('INFO', '#a7c9c8', content, '#cccccc'); }
export function cmd(content) { write('CMD', '#00f7ad', content, '#cccccc'); }
export function action(content) { write('ACTION', '#0094f7', content, '#cccccc'); }
