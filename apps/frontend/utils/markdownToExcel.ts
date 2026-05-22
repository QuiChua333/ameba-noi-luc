// utils/markdownToExcel.ts
import * as XLSX from 'xlsx';

interface ExcelConfig {
    N: string;
    shear: string;
    moment: string;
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
    // Hỗ trợ cả heading tiếng Anh (TABLE 1/2/3) và tiếng Việt (BẢNG 1/2/3)
    const sections = markdown.split(/\n(?=##\s*)/i);

    const pickSectionTable = (index: 1 | 2 | 3): string[][] => {
        const section = sections.find((s) =>
            new RegExp(`##\\s*(TABLE|BẢNG)\\s*${index}\\b`, "i").test(s)
        );

        return section ? parseSingleTable(section) : [];
    };

    const table1 = pickSectionTable(1);
    const table2 = pickSectionTable(2);
    const table3 = pickSectionTable(3);

    return { table1, table2, table3 };
}

/**
 * Chuyển đổi markdown tables sang Excel với format đặc biệt
 * TABLE 1 (L-N) ứng với N
 * TABLE 2 (L-Mx/L-My) ứng với moment
 * TABLE 3 (L-Qx/L-Qy) ứng với shear
 */
export function markdownToExcel(markdown: string, config: ExcelConfig): Uint8Array | null {
    const { table1, table2, table3 } = extractTables(markdown);
    
    if (!table1.length || !table2.length || !table3.length) {
        return null;
    }

    // Lấy headers (X1, X2, ...)
    const xHeaders = table1[0].slice(1); // Bỏ cột "Axis"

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
    const nMapping = config.N?.trim();
    const momentMapping = config.moment?.trim();
    const shearMapping = config.shear?.trim();

    // Mapping: N -> TABLE 1, moment -> TABLE 2, shear -> TABLE 3
    
    let isFirst = true;
    
    // Thêm section theo case (tránh duplicate khi case = "Cả 2")
    const shouldExportY = config.case === "Y" || config.case === "Cả 2";
    const shouldExportX = config.case === "X" || config.case === "Cả 2";

    if (shouldExportY || shouldExportX) {
        // Section N (từ TABLE 1)
        if (nMapping && nMapping !== "null") {
            addSection(nMapping, table1, isFirst);
            isFirst = false;
        }
        
        // Section Mx (từ TABLE 2)
        if (momentMapping && momentMapping !== "null") {
            addSection(momentMapping, table2, isFirst);
            isFirst = false;
        }
        
        // Section Qx (từ TABLE 3)
        if (shearMapping && shearMapping !== "null") {
            addSection(shearMapping, table3, isFirst);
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
