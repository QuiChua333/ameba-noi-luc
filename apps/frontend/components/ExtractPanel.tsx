"use client";

import React, { useState } from "react";
import { SliceItem } from "@/types";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { markdownToExcel } from "@/utils/markdownToExcel";

const TEMPLATE_A = {
    V: "V",
    H: "H",
    R: "R",
    case: "Y",
    label: "通り 常時荷重時",
};

const TEMPLATE_B = {
    V: "C",
    H: "null",
    R: "My",
    case: "Y",
    label: "フレーム",
};

const TEMPLATE_RAW = {
    V: "",
    H: "",
    R: "",
    case: "",
    label: "",
};

export default function ExtractPanel({ slices }: { slices: SliceItem[] }) {
    const [selectedTemplate, setSelectedTemplate] = useState<"A" | "B" | "raw">("A");
    const [promptObj, setPromptObj] = useState(TEMPLATE_A);
    const [prompt, setPrompt] = useState(
        JSON.stringify(TEMPLATE_A, null, 2)
    );

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [downloadName, setDownloadName] = useState<string>("ocr_result.json");

    const [execTime, setExecTime] = useState<number | null>(null);
    const [rawText, setRawText] = useState<string>("");

    // ---- xử lý chọn template ----
    const handleTemplateChange = (template: "A" | "B" | "raw") => {
        setSelectedTemplate(template);
        
        let newObj;
        if (template === "A") {
            newObj = { ...TEMPLATE_A };
        } else if (template === "B") {
            newObj = { ...TEMPLATE_B };
        } else {
            newObj = { ...TEMPLATE_RAW };
        }
        
        setPromptObj(newObj);
        
        // Chuyển đổi empty string thành "null" cho JSON
        const jsonObj = Object.fromEntries(
            Object.entries(newObj).map(([key, value]) => [
                key,
                value === "" ? "null" : value
            ])
        );
        setPrompt(JSON.stringify(jsonObj, null, 2));
    };

    // ---- cập nhật field trong form ----
    const updateField = (key: keyof typeof promptObj, value: string) => {
        const val = value.trim() === "" ? "null" : value.trim();

        const newObj = {
            ...promptObj,
            [key]: val,
        };

        setPromptObj(newObj);
        setPrompt(JSON.stringify(newObj, null, 2));
    };

    // ---- gọi backend ----
    const handleCallApi = async () => {
        if (!slices.length || isLoading) return;

        setIsLoading(true);
        setError(null);
        setExecTime(null);
        setRawText("");

        if (downloadUrl) {
            URL.revokeObjectURL(downloadUrl);
            setDownloadUrl(null);
        }

        try {
            const formData = new FormData();

            formData.append("prompt", prompt.trim());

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
                throw new Error(`API trả về mã lỗi ${res.status}`);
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

        const excelData = markdownToExcel(rawText, promptObj);
        if (!excelData) {
            alert("Không tìm thấy bảng markdown hợp lệ trong raw_text.");
            return;
        }

        const blob = new Blob([excelData], { 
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
                    Chọn Template
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                        <input
                            type="radio"
                            name="template"
                            value="A"
                            checked={selectedTemplate === "A"}
                            onChange={() => handleTemplateChange("A")}
                            style={{ marginRight: 5 }}
                        />
                        <span style={{ fontSize: 13 }}>Template ASCAL</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                        <input
                            type="radio"
                            name="template"
                            value="B"
                            checked={selectedTemplate === "B"}
                            onChange={() => handleTemplateChange("B")}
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
                        <label>V</label>
                        <input
                            type="text"
                            value={promptObj.V === "null" ? "" : promptObj.V}
                            onChange={(e) => updateField("V", e.target.value)}
                            className="input"
                            style={inputStyle}
                        />
                    </div>

                    <div>
                        <label>H</label>
                        <input
                            type="text"
                            value={promptObj.H === "null" ? "" : promptObj.H}
                            onChange={(e) => updateField("H", e.target.value)}
                            className="input"
                            style={inputStyle}
                        />
                    </div>

                    <div>
                        <label>R</label>
                        <input
                            type="text"
                            value={promptObj.R === "null" ? "" : promptObj.R}
                            onChange={(e) => updateField("R", e.target.value)}
                            className="input"
                            style={inputStyle}
                        />
                    </div>

                    <div style={{ marginTop: 10 }}>
                        <label>Case</label>
                        <select
                            value={
                                promptObj.case === "null" ? "" : promptObj.case
                            }
                            onChange={(e) =>
                                updateField("case", e.target.value)
                            }
                            className="input"
                            style={inputStyle}
                        >
                            <option value="">--Chọn--</option>
                            <option value="Y">Y</option>
                            <option value="X">X</option>
                            <option value="Cả 2">Cả 2</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label>Label</label>
                    <input
                        type="text"
                        value={
                            promptObj.label === "null" ? "" : promptObj.label
                        }
                        onChange={(e) => updateField("label", e.target.value)}
                        className="input"
                        style={inputStyle}
                    />
                </div>

                {/* JSON hiển thị (read only) */}
                <textarea
                    value={prompt}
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

            {/* Exec time */}
            {execTime !== null && (
                <div
                    style={{ marginBottom: 12, fontSize: 13, color: "#059669" }}
                >
                    Thời gian thực thi: {execTime.toFixed(2)}s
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
