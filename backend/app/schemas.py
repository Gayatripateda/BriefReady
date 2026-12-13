import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

AnalysisText = Annotated[str, Field(min_length=1, max_length=500)]


class BriefReadyModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class AnalysisRequest(BriefReadyModel):
    request_text: Annotated[str, Field(min_length=1, max_length=4000)]
    clarification_context: Annotated[str, Field(max_length=4000)] = ""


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
    id: str | None = None
    question: AnalysisText
    reason: AnalysisText
    evidence: list["EvidenceLink"] = Field(default_factory=list, max_length=10)
    priority: Literal["High", "Medium", "Low"] = "Medium"
    priority_explanation: AnalysisText = "Impact assessment unavailable."
    impact_areas: list[Literal["scope", "cost", "timeline", "implementation"]] = (
        Field(default_factory=list, max_length=4)
    )
    depends_on: list[str] = Field(default_factory=list, max_length=20)


class EvidenceLink(BriefReadyModel):
    phrase: AnalysisText
    start: int | None = None
    end: int | None = None


class ExtractedRequirement(BriefReadyModel):
    id: str | None = None
    text: AnalysisText
    kind: Literal["stated", "unclear", "to_be_confirmed"]
    evidence: list[EvidenceLink] = Field(default_factory=list, max_length=10)


class AnalysisResponse(BriefReadyModel):
    stated: list[AnalysisText] = Field(max_length=30)
    unclear: list[AnalysisText] = Field(max_length=30)
    to_be_confirmed: list[AnalysisText] = Field(max_length=30)
    project_brief: ProjectBrief
    deliverables: list[AnalysisText] = Field(max_length=30)
    clarification_questions: list[ClarificationQuestion] = Field(max_length=20)
    extracted_requirements: list[ExtractedRequirement] = Field(
        default_factory=list,
        max_length=30,
    )


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)

    email: Annotated[str, Field(min_length=3, max_length=254)]
    password: Annotated[str, Field(min_length=12, max_length=128)]

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        return value.strip().casefold() if isinstance(value, str) else value

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Enter a valid email address.")
        return value


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)

    email: Annotated[str, Field(min_length=3, max_length=254)]
    password: Annotated[str, Field(min_length=1, max_length=128)]

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        return value.strip().casefold() if isinstance(value, str) else value


class AccountResponse(BriefReadyModel):
    id: str
    email: str


class AuthResponse(BriefReadyModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: AccountResponse


class StoredBriefFields(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)

    projectName: Annotated[str, Field(max_length=500)]
    client: Annotated[str, Field(max_length=4000)]
    objective: Annotated[str, Field(max_length=4000)]
    audience: Annotated[str, Field(max_length=4000)]
    scope: Annotated[str, Field(max_length=4000)]
    experience: Annotated[str, Field(max_length=4000)]
    timeline: Annotated[str, Field(max_length=4000)]
    openItems: Annotated[str, Field(max_length=4000)]


class StoredDeliverable(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)

    id: Annotated[str, Field(min_length=1, max_length=120)]
    text: Annotated[str, Field(min_length=1, max_length=500)]
    checked: bool


class StoredQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)

    id: Annotated[str, Field(min_length=1, max_length=120)]
    question: Annotated[str, Field(min_length=1, max_length=500)]
    context: Annotated[str, Field(max_length=500)]
    answer: Annotated[str, Field(max_length=4000)] = ""
    priority: Literal["High", "Medium", "Low"] | None = None
    resolved: bool
    priorityExplanation: Annotated[str, Field(max_length=500)] | None = None
    impactAreas: list[Literal["scope", "cost", "timeline", "implementation"]] = Field(
        default_factory=list,
        max_length=4,
    )
    dependsOn: list[Annotated[str, Field(max_length=120)]] = Field(
        default_factory=list,
        max_length=20,
    )
    historyOnly: bool = False
    evidence: list[EvidenceLink] = Field(default_factory=list, max_length=10)


class StoredClarificationAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)

    question: Annotated[str, Field(min_length=1, max_length=500)]
    context: Annotated[str, Field(max_length=500)]
    answer: Annotated[str, Field(min_length=1, max_length=4000)]
    evidence: list[EvidenceLink] = Field(default_factory=list, max_length=10)


class ReviewChecklist(BaseModel):
    model_config = ConfigDict(extra="forbid")

    requirements: bool
    brief: bool
    deliverables: bool
    questions: bool


class StoredWorkspace(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)

    requestText: Annotated[str, Field(max_length=4000)]
    brief: StoredBriefFields
    deliverables: list[StoredDeliverable] = Field(max_length=30)
    questions: list[StoredQuestion] = Field(max_length=40)
    clarificationAnswers: list[StoredClarificationAnswer] = Field(
        default_factory=list,
        max_length=40,
    )
    analysis: AnalysisResponse | None = None
    savedBriefId: Annotated[str, Field(max_length=120)] = ""
    reviewStatus: Literal["draft", "confirmed"] = "draft"
    reviewChecklist: ReviewChecklist
    confirmedAt: Annotated[str, Field(max_length=64)] | None = None


class ProjectWriteRequest(BriefReadyModel):
    workspace: StoredWorkspace

    @model_validator(mode="after")
    def limit_serialized_size(self):
        if len(self.model_dump_json()) > 500_000:
            raise ValueError("The project data exceeds the 500 KB storage limit.")
        return self


class ProjectResponse(BriefReadyModel):
    id: str
    title: str
    createdAt: str
    updatedAt: str
    shareEnabled: bool = False
    workspace: StoredWorkspace


class SharedBriefResponse(BriefReadyModel):
    title: str
    updatedAt: str
    brief: StoredBriefFields
    deliverables: list[StoredDeliverable]
    reviewStatus: Literal["draft", "confirmed"]


class ShareLinkResponse(BriefReadyModel):
    share_token: str
