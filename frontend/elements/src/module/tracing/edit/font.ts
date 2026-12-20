// Reads a font file in the browser and turns one glyph per letter of the script's main
// Unicode block into outlines in the 1000 × 1000 glyph box. The font file is never uploaded.
import { parse, Font } from "opentype.js";

export interface FontGlyph {
    label: string;
    /** "upper", "lower" or null for scripts without case */
    case: "upper" | "lower" | null;
    /** SVG path data in the 1000 box, baseline at y = 780 */
    outline: string;
}

export interface FontResult {
    script: string;
    glyphs: FontGlyph[];
    /** both upper and lower case letters were found */
    hasBothCases: boolean;
}

interface Block {
    name: string;
    upper?: [number, number];
    lower?: [number, number];
    letters?: [number, number];
}

// Main letter ranges of common scripts. Latin is used only when no other script is present.
const BLOCKS: Block[] = [
    { name: "Cyrillic", upper: [0x0410, 0x042f], lower: [0x0430, 0x044f] },
    { name: "Greek", upper: [0x0391, 0x03a9], lower: [0x03b1, 0x03c9] },
    { name: "Armenian", upper: [0x0531, 0x0556], lower: [0x0561, 0x0586] },
    { name: "Hebrew", letters: [0x05d0, 0x05ea] },
    { name: "Arabic", letters: [0x0627, 0x064a] },
    { name: "Georgian", letters: [0x10d0, 0x10fa] },
    { name: "Devanagari", letters: [0x0905, 0x0939] },
    { name: "Bengali", letters: [0x0985, 0x09b9] },
    { name: "Thai", letters: [0x0e01, 0x0e2e] },
    { name: "Hangul", letters: [0x3131, 0x314e] },
    { name: "Hiragana", letters: [0x3041, 0x3096] },
    { name: "Katakana", letters: [0x30a1, 0x30fa] },
    { name: "Latin", upper: [0x0041, 0x005a], lower: [0x0061, 0x007a] },
];

export const MAX_FONT_BYTES = 10 * 1024 * 1024;
export const MAX_OUTLINE_BYTES = 20 * 1024;
const EM_UNITS = 700;
const BASELINE = 780;

/** Letters that sit outside their block's main range, inserted after another letter */
const EXTRA_AFTER: Record<number, number> = {
    0x0415: 0x0401, // Ё after Е
    0x0435: 0x0451, // ё after е
};
/** Code points inside a range that are not letters */
const NOT_LETTERS = new Set<number>([
    0x0640, // Arabic tatweel
]);

function range([a, b]: [number, number]): number[] {
    const out = [];
    for (let c = a; c <= b; c++) {
        if (NOT_LETTERS.has(c)) continue;
        out.push(c);
        if (EXTRA_AFTER[c] !== undefined) out.push(EXTRA_AFTER[c]);
    }
    return out;
}

function present(font: Font, codes: number[]): number[] {
    return codes.filter((c) => {
        const glyph = font.charToGlyph(String.fromCodePoint(c));
        return glyph && glyph.index !== 0 && glyph.path && glyph.path.commands.length > 0;
    });
}

function outlineFor(font: Font, code: number): string | null {
    const glyph = font.charToGlyph(String.fromCodePoint(code));
    // one scale for the whole font: 1 em = EM_UNITS glyph units
    const scale = EM_UNITS / font.unitsPerEm;
    const width = (glyph.advanceWidth || font.unitsPerEm) * scale;
    const x = (1000 - width) / 2;
    const path = glyph.getPath(x, BASELINE, EM_UNITS);
    for (const digits of [1, 0]) {
        const d = path.toPathData(digits);
        if (d.length <= MAX_OUTLINE_BYTES) return d;
    }
    return null;
}

export function readFont(buffer: ArrayBuffer): FontResult {
    const font = parse(buffer);
    type Found = { block: Block; upper: number[]; lower: number[]; letters: number[]; count: number };
    const found: Found[] = BLOCKS.map((block) => {
        const upper = block.upper ? present(font, range(block.upper)) : [];
        const lower = block.lower ? present(font, range(block.lower)) : [];
        const letters = block.letters ? present(font, range(block.letters)) : [];
        return { block, upper, lower, letters, count: upper.length + lower.length + letters.length };
    });
    // Latin is used only when no other script is present
    const others = found.filter((f) => f.block.name !== "Latin" && f.count > 0).sort((a, b) => b.count - a.count);
    const latin = found.find((f) => f.block.name === "Latin" && f.count > 0);
    const best = others[0] || latin;
    if (!best) {
        return { script: "", glyphs: [], hasBothCases: false };
    }
    const glyphs: FontGlyph[] = [];
    const push = (codes: number[], letterCase: FontGlyph["case"]) => {
        for (const code of codes) {
            const outline = outlineFor(font, code);
            if (outline) glyphs.push({ label: String.fromCodePoint(code), case: letterCase, outline });
        }
    };
    const hasBothCases = best.upper.length > 0 && best.lower.length > 0;
    if (best.letters.length) {
        push(best.letters, null);
    } else {
        push(best.upper, hasBothCases ? "upper" : null);
        push(best.lower, hasBothCases ? "lower" : null);
    }
    return { script: best.block.name, glyphs, hasBothCases };
}
