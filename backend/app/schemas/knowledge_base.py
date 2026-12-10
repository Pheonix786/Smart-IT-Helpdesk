from typing import Optional
from pydantic import BaseModel, Field, ConfigDict


class KnowledgeArticleCreate(BaseModel):
    title: str = Field(min_length=5, max_length=180)
    summary: str = Field(min_length=10, max_length=500)
    content: str = Field(min_length=20)
    category: str = Field(min_length=2, max_length=80)
    tags: list[str] = Field(default_factory=list, max_length=20)
    status: str = "draft"


class KnowledgeArticleUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=5, max_length=180)
    summary: Optional[str] = Field(default=None, min_length=10, max_length=500)
    content: Optional[str] = Field(default=None, min_length=20)
    category: Optional[str] = Field(default=None, min_length=2, max_length=80)
    tags: Optional[list[str]] = Field(default=None, max_length=20)
    status: Optional[str] = None


class KnowledgeFeedbackCreate(BaseModel):
    helpful: bool
    comment: Optional[str] = Field(default=None, max_length=1000)


class KnowledgeArticleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    summary: str
    content: str
    category: str
    tags: list[str]
    status: str
    created_by: int
    updated_by: Optional[int] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    published_at: Optional[str] = None
