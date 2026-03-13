// utils/markdownToExcel.ts
import * as XLSX from 'xlsx';

interface ExcelConfig {
    V: string;
    H: string;
    R: string;
    case: string;
    label: string;
}

/**
 * Parse một bảng markdown đơn thành mảng 2D
 */
function parseSingleTable(tableText: string): string[][] {
    const lines = tableText
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.length > 0 && l.includes('|'));

    const rows: string[][] = [];

    for (const line of lines) {
        // Bỏ dòng separator
        if (/^\|?\s*:?-{3,}/.test(line)) continue;

        const cells = line
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map(c => c.trim());

        rows.push(cells);
    }

    return rows;
}

/**
 * Tách raw_text thành 3 bảng riêng biệt
 */
function extractTables(markdown: string): { 
    table1: string[][], 
    table2: string[][], 
    table3: string[][] 
} {
    // Tìm các section TABLE 1, TABLE 2, TABLE 3
    const table1Match = markdown.match(/TABLE 1[\s\S]*?\n(\|[\s\S]*?)(?=\n##|\n---|$)/i);
    const table2Match = markdown.match(/TABLE 2[\s\S]*?\n(\|[\s\S]*?)(?=\n##|\n---|$)/i);
    const table3Match = markdown.match(/TABLE 3[\s\S]*?\n(\|[\s\S]*?)(?=\n##|\n---|$)/i);

    const table1 = table1Match ? parseSingleTable(table1Match[1]) : [];
    const table2 = table2Match ? parseSingleTable(table2Match[1]) : [];
    const table3 = table3Match ? parseSingleTable(table3Match[1]) : [];

    return { table1, table2, table3 };
}

/**
 * Chuyển đổi markdown tables sang Excel với format đặc biệt
 * TABLE 1 (L-N) ứng với V
 * TABLE 2 (L-Mx) ứng với R
 * TABLE 3 (L-Qx) ứng với H
 */
export function markdownToExcel(markdown: string, config: ExcelConfig): Uint8Array | null {
    const { table1, table2, table3 } = extractTables(markdown);
    
    if (!table1.length || !table2.length || !table3.length) {
        return null;
    }

    // Lấy headers (X1, X2, ...) và Y-labels (Y1, Y2, ...)
    const xHeaders = table1[0].slice(1); // Bỏ cột "Axis"
    const yLabels = table1.slice(1).map(row => row[0].replace(/\*\*/g, '').trim());

    // Tạo workbook
    const wb = XLSX.utils.book_new();
    const wsData: any[][] = [];

    const labelPrefix = config.label || "L";
    
    // Header row với label chính
    wsData.push([labelPrefix]);
    
    // Row với X headers
    wsData.push(['', ...xHeaders]);

    // Function để thêm một section vào Excel
    const addSection = (sectionKey: string, table: string[][], isFirstSection: boolean) => {
        // Không thêm dòng trống trước section đầu tiên
        if (!isFirstSection) {
            wsData.push([]);
        }
        
        // Thêm header cho section
        const sectionLabel = `${labelPrefix}-${sectionKey}`;
        wsData.push([sectionLabel]);
        
        // Lấy dữ liệu từ bảng (bỏ header)
        const dataRows = table.slice(1);
        
        for (const row of dataRows) {
            const yLabel = row[0].replace(/\*\*/g, '').trim();
            const values = row.slice(1);
            // Thêm Y-label vào cột đầu tiên, data vào các cột tiếp theo
            wsData.push([yLabel, ...values]);
        }
    };

    // Xác định các section cần thêm dựa vào config
    const vMapping = config.V?.trim();
    const rMapping = config.R?.trim();
    const hMapping = config.H?.trim();

    // Mapping: V -> TABLE 1 (N), R -> TABLE 2 (Mx), H -> TABLE 3 (Qx)
    
    let isFirst = true;
    
    // Thêm section theo case
    if (config.case === "Y" || config.case === "Cả 2") {
        // Section N (từ TABLE 1)
        if (vMapping && vMapping !== "null") {
            addSection(vMapping, table1, isFirst);
            isFirst = false;
        }
        
        // Section Mx (từ TABLE 2)
        if (rMapping && rMapping !== "null") {
            addSection(rMapping, table2, isFirst);
            isFirst = false;
        }
        
        // Section Qx (từ TABLE 3)
        if (hMapping && hMapping !== "null") {
            addSection(hMapping, table3, isFirst);
            isFirst = false;
        }
    }

    if (config.case === "X" || config.case === "Cả 2") {
        // Section N (từ TABLE 1)
        if (vMapping && vMapping !== "null") {
            addSection(vMapping, table1, isFirst);
            isFirst = false;
        }
        
        // Section Mx (từ TABLE 2)
        if (rMapping && rMapping !== "null") {
            addSection(rMapping, table2, isFirst);
            isFirst = false;
        }
        
        // Section Qx (từ TABLE 3)
        if (hMapping && hMapping !== "null") {
            addSection(hMapping, table3, isFirst);
            isFirst = false;
        }
    }

    // Tạo worksheet
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    
    // Thêm worksheet vào workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Results');
    
    // Xuất ra buffer
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    
    return new Uint8Array(wbout);
}
