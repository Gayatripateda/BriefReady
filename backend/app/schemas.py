from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

AnalysisText = Annotated[str, Field(min_length=1, max_length=500)]


class BriefReadyModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class AnalysisRequest(BriefReadyModel):
    request_text: Annotated[str, Field(min_length=1, max_length=4000)]


class ProjectBrief(BriefReadyModel):
    project_name: AnalysisText | None
    client_name: AnalysisText | None
    objective: AnalysisText | None
    target_audience: AnalysisText | None
    scope: list[AnalysisText] = Field(max_length=20)
    experience: AnalysisText | None
    timeline: AnalysisText | None
    open_items: list[AnalysisText] = Field(max_length=20)


class ClarificationQuestion(BriefReadyModel):
    question: AnalysisText
    reason: AnalysisText


class AnalysisResponse(BriefReadyModel):
    stated: list[AnalysisText] = Field(max_length=30)
    unclear: list[AnalysisText] = Field(max_length=30)
    to_be_confirmed: list[AnalysisText] = Field(max_length=30)
    project_brief: ProjectBrief
    deliverables: list[AnalysisText] = Field(max_length=30)
    clarification_questions: list[ClarificationQuestion] = Field(max_length=20)
