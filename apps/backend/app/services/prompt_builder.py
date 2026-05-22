import json
from pathlib import Path
from typing import Any

from app.models.prompt_config import PromptConfig
from string import Template

BASE_DIR = Path(__file__).resolve().parent.parent
PROMPT_DIR = BASE_DIR / "prompts"


def parse_prompt_config(raw_prompt: str) -> PromptConfig:
    """
    FE gửi prompt là JSON string. Hỗ trợ:

        Mới: {"N": "V", "Qx": "H", "Mx": "R", "label": "...", "case": "Y"}
        Cũ : {"V": "V", "H": "H", "R": "R", "label": "...", "case": "Y"}

    Hàm này parse về PromptConfig.
    """
    try:
        data: dict[str, Any] = json.loads(raw_prompt)

        if not isinstance(data, dict):
            raise ValueError("Prompt JSON must be an object")

        case_value = str(data.get("case", "")).strip().upper()
        if case_value not in {"X", "Y"}:
            raise ValueError("'case' must be either 'X' or 'Y'")

        def pick(*keys: str, default: str = "null") -> str:
            for key in keys:
                if key in data:
                    value = str(data[key]).strip()
                    return value if value else "null"
            return default

        if case_value == "Y":
            # Payload mới ưu tiên Mx/Qx cho case Y.
            moment_key = pick("Mx", "R")
            shear_key = pick("Qx", "H")
        else:
            # Payload mới ưu tiên My/Qy cho case X.
            moment_key = pick("My", "R")
            shear_key = pick("Qy", "H")

        return PromptConfig(
            vertical_key=pick("N", "V"),
            shear_key=shear_key,
            moment_key=moment_key,
            label=pick("label", default=""),
            case=case_value,
        )
    except Exception as exc:
        raise ValueError(f"Invalid prompt format: {exc}") from exc


def build_prompt_from_case(config: PromptConfig) -> str:
    """
    Dựa vào config.case -> chọn file case-<case>.txt

    Template mới sử dụng các placeholder dạng:
        $VERTICAL_KEY, $MOMENT_KEY, $SHEAR_KEY, $labelHint
    """

    case_upper = config.case.upper()
    template_path = PROMPT_DIR / f"case-{case_upper}.txt"

    if not template_path.exists():
        raise FileNotFoundError(f"Prompt template not found for case {case_upper}")

    # Đọc template dạng raw text
    raw_template = template_path.read_text(encoding="utf-8")

    # Dùng Template thay cho .format()
    template = Template(raw_template)

    formatted = template.substitute(
        VERTICAL_KEY=config.vertical_key,
        MOMENT_KEY=config.moment_key,
        SHEAR_KEY=config.shear_key,
        labelHint=config.label,  # ví dụ: "通り 常時荷重時"
    )

    return formatted


def build_table_metadata_from_config(config: PromptConfig) -> list[tuple[str, str]]:
        """
        Sinh tiêu đề bảng theo cấu hình FE gửi lên.

        Ví dụ case Y:
            - Bảng 2: L–Mx (trích xuất `R`)
            - Bảng 3: L–Qx (trích xuất `H`)

        Ví dụ case X:
            - Bảng 2: L–My (trích xuất `R`/`Mx`...)
            - Bảng 3: L–Qy (trích xuất `H`/`null`...)
        """
        moment_axis = "Mx" if config.case == "Y" else "My"
        shear_axis = "Qx" if config.case == "Y" else "Qy"

        return [
                ("table1", f"L–N (trích xuất `{config.vertical_key}`)"),
                ("table2", f"L–{moment_axis} (trích xuất `{config.moment_key}`)"),
                ("table3", f"L–{shear_axis} (trích xuất `{config.shear_key}`)"),
        ]