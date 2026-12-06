from pydantic import BaseModel, Field


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class SecurityQuestionUpdate(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    security_question: str = Field(min_length=10, max_length=255)
    security_answer: str = Field(min_length=2, max_length=120)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=150)
    security_answer: str = Field(min_length=2, max_length=120)
    new_password: str = Field(min_length=8, max_length=128)
