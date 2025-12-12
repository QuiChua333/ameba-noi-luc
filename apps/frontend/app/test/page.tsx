"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const rawText = `
Here are the extracted tables based on the provided diagrams.

### **TABLE 1 — L–N (extract \`V\`)**

| Axis | X1 | X2 | X3 | X4 | X5 | X6 | X7 | X8 | X9 | X10 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Y1** | 75 | 105 | 100 | 49 | 48 | 39 | 24 | 23 | 31 | 21 |
| **Y2** | 129 | 187 | 89 | 34 | 40 | 41 | 44 | 45 | 76 | 34 |
| **Y3** | 6.9 | null | 99 | 33 | null | null | null | null | 32 | 25 |
| **Y4** | 134 | 201 | 92 | 43 | 59 | 61 | 89 | 77 | 89 | 27 |
| **Y5** | 165 | 136 | 145 | 74 | null | null | null | null | 35 | 27 |
| **Y6** | null | 124 | 91 | 54 | 35 | 38 | 66 | 64 | 68 | 44 |

### **TABLE 2 — L–Mx (extract \`R\`)**

| Axis | X1 | X2 | X3 | X4 | X5 | X6 | X7 | X8 | X9 | X10 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Y1** | 4.0 | 2.8 | -0.4 | 0.4 | 0.6 | 0.5 | 0.4 | 0.4 | -1.5 | -2.0 |
| **Y2** | 8.1 | 1.0 | -1.1 | 0.7 | 0.8 | 0.9 | 0.9 | 1.0 | 2.1 | -2.2 |
| **Y3** | null | null | -6.3 | 0.6 | null | null | null | null | 2.8 | -1.1 |
| **Y4** | 9.8 | -0.9 | 0.2 | 0.5 | 0.9 | 0.7 | 1.0 | 0.8 | 2.1 | -0.9 |
| **Y5** | 6.4 | 2.7 | -0.9 | -1.2 | null | null | null | null | 2.8 | -1.3 |
| **Y6** | null | -9.1 | 3.3 | 0.5 | 0.9 | 0.0 | 1.3 | 1.5 | 2.2 | -4.2 |

### **TABLE 3 — L–Qx (extract \`H\`)**

| Axis | X1 | X2 | X3 | X4 | X5 | X6 | X7 | X8 | X9 | X10 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Y1** | 3.1 | 1.4 | -1.7 | 0.0 | 0.2 | 0.1 | 0.1 | 0.1 | 0.6 | -1.2 |
| **Y2** | 6.9 | -0.3 | -2.3 | 0.1 | 0.2 | 0.3 | 0.3 | 0.3 | 0.7 | -1.3 |
| **Y3** | null | null | -7.2 | 0.1 | null | null | null | null | 1.2 | -0.9 |
| **Y4** | 8.2 | -2.6 | -1.0 | -0.3 | 0.3 | 0.2 | 0.3 | 0.2 | 0.6 | -0.7 |
| **Y5** | 5.0 | 1.9 | -2.0 | -1.4 | null | null | null | null | 1.3 | -0.9 |
| **Y6** | null | -9.8 | 2.1 | -0.1 | 0.2 | -0.1 | 0.4 | 0.6 | 1.1 | -3.0 |
`;

export default function TestMarkdown() {
  return (
    <div style={{ padding: 20 }}>
      <h2>Test markdown render</h2>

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
    </div>
  );
}
