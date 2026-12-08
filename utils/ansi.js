import { styleText } from 'node:util';

// Same detection as Node itself (TTY, NO_COLOR, NODE_DISABLE_COLORS, FORCE_COLOR).
export const supportsColor = styleText('bold', 'x') !== 'x';

const rgb = (color) => {
    const digits = color.slice(1);
    const value = Number.parseInt(digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits, 16);
    return `${(value >> 16) & 255};${(value >> 8) & 255};${value & 255}`;
};

export function createColors(enabled = supportsColor) {
    const style = (open, close) => (text) => (enabled ? `\x1b[${open}m${text}\x1b[${close}m` : String(text));
    return {
        hex: (color) => style(`38;2;${rgb(color)}`, 39),
        bgHex: (color) => style(`48;2;${rgb(color)}`, 49),
        bold: style(1, 22),
        dim: style(2, 22),
        gray: style(90, 39),
        yellow: style(33, 39)
    };
}

export const { hex, bgHex, bold, dim, gray, yellow } = createColors();
