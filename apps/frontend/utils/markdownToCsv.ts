// app/utils/markdownToCsv.ts

// Parse bảng Markdown (GFM) đơn giản -> mảng 2D
export function parseMarkdownTable(markdown: string): string[][] {
    const lines = markdown
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && l.includes("|"));

    const rows: string[][] = [];

    for (const line of lines) {
        // bỏ dòng separator: | --- | --- |
        if (/^\|?\s*:?-{3,}/.test(line)) continue;

        const cells = line
            .replace(/^\|/, "")  // bỏ | ở đầu
            .replace(/\|$/, "")  // bỏ | ở cuối
            .split("|")
            .map((c) => c.trim());

        rows.push(cells);
    }

    return rows;
}

// Escape mỗi ô để hợp chuẩn CSV
function escapeCsvCell(value: string): string {
    if (value == null) return "";
    const str = String(value);
    const mustQuote = /[",\n\r]/.test(str);
    let result = str.replace(/"/g, '""'); // escape dấu "
    if (mustQuote) {
        result = `"${result}"`;
    }
    return result;
}

// Convert mảng 2D -> chuỗi CSV
export function toCsvString(rows: string[][]): string {
    return rows
        .map((row) => row.map((cell) => escapeCsvCell(cell)).join(","))
        .join("\r\n");
}

// Helper full: truyền thẳng markdown -> trả về CSV string
export function markdownToCsv(markdown: string): string | null {
    const rows = parseMarkdownTable(markdown);
    if (!rows.length) return null;
    return toCsvString(rows);
}
