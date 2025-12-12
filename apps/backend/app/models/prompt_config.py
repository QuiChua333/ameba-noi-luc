from pydantic import BaseModel


class PromptConfig(BaseModel):
    V: str
    H: str
    R: str
    label: str
    case: str
