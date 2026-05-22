from typing import Literal

from pydantic import BaseModel


class PromptConfig(BaseModel):
    vertical_key: str
    shear_key: str
    moment_key: str
    label: str
    case: Literal["X", "Y"]
