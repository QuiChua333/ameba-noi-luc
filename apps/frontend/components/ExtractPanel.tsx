"use client";

import React, { useMemo, useState } from "react";
import { SliceItem } from "@/types";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { markdownToExcel } from "@/utils/markdownToExcel";

type CaseType = "Y" | "X";
type TemplateType = "ASCAL" | "NBUS" | "raw";

type PromptFormState = {
    N: string;
    shear: string;
    moment: string;
    label: string;
};

const CASE_FIELD_KEYS: Record<CaseType, { shear: "Qx" | "Qy"; moment: "Mx" | "My" }> = {
    Y: { shear: "Qx", moment: "Mx" },
    X: { shear: "Qy", moment: "My" },
};

const TEMPLATE_DEFAULTS: Record<CaseType, Record<"ASCAL" | "NBUS", PromptFormState>> = {
    Y: {
        ASCAL: {
            N: "V",
            shear: "H",
            moment: "R",
            label: "通り 常時荷重時",
        },
        NBUS: {
            N: "C",
            shear: "null",
            moment: "My",
            label: "フレーム",
        },
    },
    X: {
        ASCAL: {
            N: "V",
            shear: "H",
            moment: "R",
            label: "通り 常時荷重時",
        },
        NBUS: {
            N: "V",
            shear: "null",
            moment: "Mx",
            label: "通り 常時荷重時",
        },
    },
};

function normalizeValue(value: string): string {
    return value.trim() === "" ? "null" : value.trim();
}

function toInputValue(value: string): string {
    return value === "null" ? "" : value;
}

function buildDefaultForm(caseType: CaseType, template: TemplateType): PromptFormState {
    if (template === "raw") {
        return {
            N: "",
            shear: "",
            moment: "",
            label: "",
        };
    }

    return { ...TEMPLATE_DEFAULTS[caseType][template] };
}

function buildPromptPreview(state: PromptFormState, caseType: CaseType) {
    const keys = CASE_FIELD_KEYS[caseType];

    return {
        N: normalizeValue(state.N),
        [keys.shear]: normalizeValue(state.shear),
        [keys.moment]: normalizeValue(state.moment),
        case: caseType,
        label: normalizeValue(state.label),
    };
}

export default function ExtractPanel({ slices }: { slices: SliceItem[] }) {
    const [selectedCase, setSelectedCase] = useState<CaseType>("Y");
    const [selectedTemplate, setSelectedTemplate] = useState<TemplateType>("ASCAL");
    const [promptForm, setPromptForm] = useState<PromptFormState>(() =>
        buildDefaultForm("Y", "ASCAL")
    );

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [downloadName, setDownloadName] = useState<string>("ocr_result.json");

    const [execTime, setExecTime] = useState<number | null>(null);
    const [rawText, setRawText] = useState<string>("");
    const [batchInfo, setBatchInfo] = useState<{ numBatches?: number; numFiles?: number } | null>(null);

    const promptPreview = useMemo(
        () => JSON.stringify(buildPromptPreview(promptForm, selectedCase), null, 2),
        [promptForm, selectedCase]
    );

    const dynamicFieldKeys = CASE_FIELD_KEYS[selectedCase];

    const excelConfig = useMemo(
        () => ({
            N: normalizeValue(promptForm.N),
            shear: normalizeValue(promptForm.shear),
            moment: normalizeValue(promptForm.moment),
            case: selectedCase,
            label: normalizeValue(promptForm.label),
        }),
        [promptForm, selectedCase]
    );

    const handleCaseChange = (caseType: CaseType) => {
        setSelectedCase(caseType);
        setPromptForm(buildDefaultForm(caseType, selectedTemplate));
    };

    // ---- xử lý chọn template ----
    const handleTemplateChange = (template: TemplateType) => {
        setSelectedTemplate(template);
        setPromptForm(buildDefaultForm(selectedCase, template));
    };

    // ---- cập nhật field trong form ----
    const updateField = (key: keyof PromptFormState, value: string) => {
        setPromptForm((prev) => ({
            ...prev,
            [key]: value,
        }));
    };

    // ---- gọi backend ----
    const handleCallApi = async () => {
        if (!slices.length || isLoading) return;

        setIsLoading(true);
        setError(null);
        setExecTime(null);
        setRawText("");
        setBatchInfo(null);

        if (downloadUrl) {
            URL.revokeObjectURL(downloadUrl);
            setDownloadUrl(null);
        }

        try {
            const formData = new FormData();

            formData.append("prompt", promptPreview);

            await Promise.all(
                slices.map(async (s) => {
                    const res = await fetch(s.src);
                    const blob = await res.blob();
                    const filename = `Y${s.index}_${s.originalName}`;
                    formData.append("files", blob, filename);
                })
            );

            const API_URL = process.env.NEXT_PUBLIC_API_URL;

            const start = performance.now();

            const res = await fetch(`${API_URL}/api/ocr-gemini`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                const errorDetail = await res.text();

                // Handle specific rate limit errors
                if (res.status === 500 && errorDetail.includes("quota exceeded")) {
                    throw new Error(
                        "Gemini API quota exceeded. Please wait a moment before trying again, " +
                        "or consider using fewer images at once."
                    );
                } else if (res.status === 500 && errorDetail.includes("rate limit")) {
                    throw new Error(
                        "Gemini API rate limit exceeded. Please wait a few moments before trying again."
                    );
                }

                throw new Error(`API trả về mã lỗi ${res.status}: ${errorDetail}`);
            }

            let data: any;
            try {
                data = await res.json();
            } catch {
                const fallback = await res.text();
                data = { raw_text: fallback };
            }

            const end = performance.now();
            setExecTime((end - start) / 1000);

            if (typeof data?.raw_text === "string") {
                setRawText(data.raw_text);
            } else {
                setRawText("");
            }

            // Extract batch info
            if (data?.num_batches && data?.num_files) {
                setBatchInfo({
                    numBatches: data.num_batches,
                    numFiles: data.num_files
                });
            }

            const jsonString = JSON.stringify(data, null, 2);
            const blob = new Blob([jsonString], {
                type: "application/json;charset=utf-8",
            });
            const url = URL.createObjectURL(blob);

            const headerName =
                res.headers.get("x-filename") ||
                res.headers.get("content-disposition") ||
                "";

            let fileName = "ocr_result.json";
            const match = /filename="?([^"]+)"?/.exec(headerName);
            if (match && match[1]) fileName = match[1];

            setDownloadUrl(url);
            setDownloadName(fileName);
        } catch (err: any) {
            setError(err?.message || "Có lỗi xảy ra khi gọi API backend.");
        } finally {
            setIsLoading(false);
        }
    };

    // ---- tải Excel ----
    const handleDownloadExcel = () => {
        if (!rawText) return;

        const excelData = markdownToExcel(rawText, excelConfig);
        if (!excelData) {
            alert("Không tìm thấy bảng markdown hợp lệ trong raw_text.");
            return;
        }

        const excelBuffer = new ArrayBuffer(excelData.byteLength);
        new Uint8Array(excelBuffer).set(excelData);

        const blob = new Blob([excelBuffer], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");

        a.href = url;
        a.download = "ocr_result.xlsx";

        document.body.appendChild(a);
        a.click();
        a.remove();

        URL.revokeObjectURL(url);
    };

    return (
        <div>
            <p
                style={{
                    marginTop: 0,
                    marginBottom: 8,
                    fontSize: 14,
                    color: "#4b5563",
                }}
            >
                Bước 3: Nhập mẫu và tiến hành trích xuất OCR
            </p>

            {/* Template Selector */}
            <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                    Chọn Case
                </div>
                <div style={{ display: "flex", gap: 12 }}>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                        <input
                            type="radio"
                            name="case"
                            value="Y"
                            checked={selectedCase === "Y"}
                            onChange={() => handleCaseChange("Y")}
                            style={{ marginRight: 5 }}
                        />
                        <span style={{ fontSize: 13 }}>Case Y</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                        <input
                            type="radio"
                            name="case"
                            value="X"
                            checked={selectedCase === "X"}
                            onChange={() => handleCaseChange("X")}
                            style={{ marginRight: 5 }}
                        />
                        <span style={{ fontSize: 13 }}>Case X</span>
                    </label>
                </div>
            </div>

            <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                    Chọn Template
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                        <input
                            type="radio"
                            name="template"
                            value="ASCAL"
                            checked={selectedTemplate === "ASCAL"}
                            onChange={() => handleTemplateChange("ASCAL")}
                            style={{ marginRight: 5 }}
                        />
                        <span style={{ fontSize: 13 }}>Template ASCAL</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                        <input
                            type="radio"
                            name="template"
                            value="NBUS"
                            checked={selectedTemplate === "NBUS"}
                            onChange={() => handleTemplateChange("NBUS")}
                            style={{ marginRight: 5 }}
                        />
                        <span style={{ fontSize: 13 }}>Template NBUS</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                        <input
                            type="radio"
                            name="template"
                            value="raw"
                            checked={selectedTemplate === "raw"}
                            onChange={() => handleTemplateChange("raw")}
                            style={{ marginRight: 5 }}
                        />
                        <span style={{ fontSize: 13 }}>Raw (Tự điền)</span>
                    </label>
                </div>
            </div>

            {/* Form nhập prompt */}
            <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                    Form
                </div>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 10,
                    }}
                >
                    <div>
                        <label>N</label>
                        <input
                            type="text"
                            value={toInputValue(promptForm.N)}
                            onChange={(e) => updateField("N", e.target.value)}
                            className="input"
                            style={inputStyle}
                        />
                    </div>

                    <div>
                        <label>{dynamicFieldKeys.shear}</label>
                        <input
                            type="text"
                            value={toInputValue(promptForm.shear)}
                            onChange={(e) => updateField("shear", e.target.value)}
                            className="input"
                            style={inputStyle}
                        />
                    </div>

                    <div>
                        <label>{dynamicFieldKeys.moment}</label>
                        <input
                            type="text"
                            value={toInputValue(promptForm.moment)}
                            onChange={(e) => updateField("moment", e.target.value)}
                            className="input"
                            style={inputStyle}
                        />
                    </div>
                </div>

                <div>
                    <label>Label</label>
                    <input
                        type="text"
                        value={toInputValue(promptForm.label)}
                        onChange={(e) => updateField("label", e.target.value)}
                        className="input"
                        style={inputStyle}
                    />
                </div>

                {/* JSON hiển thị (read only) */}
                <textarea
                    value={promptPreview}
                    readOnly
                    rows={6}
                    style={{
                        width: "100%",
                        marginTop: 10,
                        borderRadius: 8,
                        border: "1px solid #d1d5db",
                        padding: 10,
                        fontSize: 13,
                        background: "#f3f4f6",
                        color: "#374151",
                    }}
                />
            </div>

            {/* Action */}
            <div
                style={{
                    marginBottom: 12,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                }}
            >
                <div style={{ fontSize: 13, color: "#4b5563" }}>
                    Đang có <strong>{slices.length}</strong> ảnh slice.
                </div>

                <button
                    type="button"
                    onClick={handleCallApi}
                    disabled={!slices.length || isLoading}
                    style={buttonPrimary(isLoading, !slices.length)}
                >
                    {isLoading
                        ? "Đang xử lý..."
                        : "Tiến hành trích xuất OCR"}
                </button>
            </div>

            {/* Exec time và Batch info */}
            {(execTime !== null || batchInfo) && (
                <div
                    style={{
                        marginBottom: 12,
                        fontSize: 13,
                        color: "#059669",
                        display: "flex",
                        gap: 16,
                        flexWrap: "wrap"
                    }}
                >
                    {execTime !== null && (
                        <span>Thời gian thực thi: {execTime.toFixed(2)}s</span>
                    )}
                    {batchInfo && (
                        <span>
                            Đã xử lý {batchInfo.numFiles ?? 0} ảnh trong {batchInfo.numBatches ?? 0} batch
                            {(batchInfo.numBatches ?? 0) > 1 && " (để tránh rate limit)"}
                        </span>
                    )}
                </div>
            )}

            {/* Warning nếu bị split batches */}
            {batchInfo && (batchInfo.numBatches ?? 0) > 1 && (
                <div
                    style={{
                        marginBottom: 12,
                        padding: 10,
                        borderRadius: 8,
                        background: "#fef3c7",
                        border: "1px solid #fbbf24",
                        fontSize: 13,
                        color: "#92400e",
                    }}
                >
                    ⚠️ Kết quả được xử lý qua {batchInfo.numBatches ?? 0} batch nên có thể bị tách thành nhiều bảng.
                    Để có kết quả liền mạch, hãy giảm số ảnh xuống ≤10 hoặc liên hệ admin để tăng batch limit.
                </div>
            )}

            {/* Error */}
            {error && (
                <div
                    style={{
                        marginBottom: 12,
                        padding: 10,
                        borderRadius: 8,
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        fontSize: 13,
                        color: "#b91c1c",
                    }}
                >
                    {error}
                </div>
            )}

            {/* JSON Download */}
            <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                    Kết quả chưa xử lý (file JSON)
                </div>

                {downloadUrl ? (
                    <a
                        href={downloadUrl}
                        download={downloadName}
                        style={buttonDownload}
                    >
                        Tải kết quả JSON
                    </a>
                ) : (
                    <div style={{ fontSize: 13, color: "#6b7280" }}>
                        Chưa có file kết quả.
                    </div>
                )}
            </div>

            {/* Markdown & CSV */}
            <div>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 4,
                    }}
                >
                    <div style={{ fontSize: 13, fontWeight: 600 }}>
                        Kết quả Markdown
                    </div>

                    <button
                        type="button"
                        onClick={handleDownloadExcel}
                        disabled={!rawText}
                        style={buttonCsv(!!rawText)}
                    >
                        Tải Excel
                    </button>
                </div>

                {rawText ? (
                    <div
                        className="markdown-body"
                        style={{
                            border: "1px solid #e5e7eb",
                            background: "#f9fafb",
                            padding: 12,
                            borderRadius: 8,
                            maxHeight: 500,
                            overflowY: "auto",
                        }}
                    >
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {rawText}
                        </ReactMarkdown>
                    </div>
                ) : (
                    <div style={{ fontSize: 13, color: "#6b7280" }}>
                        Chưa có kết quả markdown.
                    </div>
                )}
            </div>
        </div>
    );
}

/* ---- mini styles ---- */
const inputStyle: React.CSSProperties = {
    width: "100%",
    borderRadius: 6,
    border: "1px solid #d1d5db",
    padding: "6px 8px",
    fontSize: 13,
};

const buttonPrimary = (
    isLoading: boolean,
    disabled: boolean
): React.CSSProperties => ({
    padding: "8px 16px",
    borderRadius: 999,
    border: "1px solid #2563eb",
    background: disabled || isLoading ? "#bfdbfe" : "#2563eb",
    color: "#ffffff",
    fontSize: 14,
    fontWeight: 600,
    cursor: disabled || isLoading ? "not-allowed" : "pointer",
    opacity: disabled || isLoading ? 0.7 : 1,
});

const buttonDownload: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "8px 14px",
    borderRadius: 999,
    border: "1px solid #16a34a",
    background: "#22c55e",
    color: "#ffffff",
    fontSize: 14,
    fontWeight: 600,
    textDecoration: "none",
};

const buttonCsv = (enabled: boolean): React.CSSProperties => ({
    padding: "6px 12px",
    borderRadius: 999,
    border: "1px solid #16a34a",
    background: enabled ? "#22c55e" : "#22c55e",
    color: "#ffffff",
    fontSize: 12,
    fontWeight: 600,
    cursor: enabled ? "pointer" : "not-allowed",
    opacity: enabled ? 1 : 0.7,
});
