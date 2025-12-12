import json
from pathlib import Path

from app.models.prompt_config import PromptConfig
from string import Template

BASE_DIR = Path(__file__).resolve().parent.parent
PROMPT_DIR = BASE_DIR / "prompts"


def parse_prompt_config(raw_prompt: str) -> PromptConfig:
    """
    FE gửi prompt là JSON string, ví dụ (giữ backward-compat):

        {"V": "V:", "H": "H:", "R": "R:", "label": "通り 常時荷重時", "case": "Y"}

    Hàm này parse về PromptConfig.
    """
    try:
        data = json.loads(raw_prompt)
        return PromptConfig(**data)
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
        VERTICAL_KEY=config.V,   # ví dụ: "V:" hoặc "C:"
        MOMENT_KEY=config.R,     # ví dụ: "R:" hoặc "My:"
        SHEAR_KEY=config.H,      # ví dụ: "H:" hoặc "NONE"
        labelHint=config.label,  # ví dụ: "通り 常時荷重時"
    )

    return formatted