"""Validated API inputs."""
import re
from typing import Annotated, Literal
from urllib.parse import urlsplit
from pydantic import BaseModel, EmailStr, Field, field_validator

# Номер магазина в адресе: больше в SQLite не помещается
ShopId = Annotated[int, Field(ge=1, le=2**31)]


MailCode = Annotated[str, Field(pattern=r"^[0-9]{6}$")]


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    code: MailCode | None = None  # из письма; без него сервер это письмо и шлёт
    name: str = Field(default="", max_length=80)
    region: str = Field(default="tashkent", min_length=1, max_length=40)
    lang: Literal["ru", "uz", "en"] = "ru"


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotIn(BaseModel):
    email: EmailStr
    lang: Literal["ru", "uz", "en"] = "ru"


class ResetIn(BaseModel):
    email: EmailStr
    code: MailCode
    password: str = Field(min_length=6, max_length=128)


class ProfileIn(BaseModel):
    name: str = Field(default="", max_length=80)
    region: str = Field(default="tashkent", min_length=1, max_length=40)
    lang: Literal["ru", "uz", "en"] = "ru"


class PasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class TrackIn(BaseModel):
    product_id: str = Field(min_length=1, max_length=80)
    target_price: int | None = Field(default=None, gt=0, le=10**12)
    contact: str = Field(default="", max_length=200)
    # Присылать ли письма о ценах; None — человек сейчас не выбирал
    letters: bool | None = None


class LettersIn(BaseModel):
    on: bool


class SearchIn(BaseModel):
    query: str = Field(max_length=200)
    results: int = Field(default=0, ge=0, le=1000000)
    lang: Literal["ru", "uz", "en"] = "ru"


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    # Длинный прошлый ответ не повод отказать в новом: модели уходит начало, см. build_messages
    content: str = Field(max_length=4000)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    lang: Literal["ru", "uz", "en"] = "ru"
    product_id: str | None = None
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)


class CompareVerdictIn(BaseModel):
    product_ids: list[str] = Field(min_length=2, max_length=4)
    lang: Literal["ru", "uz", "en"] = "ru"


class BundleIn(BaseModel):
    query: str = Field(min_length=2, max_length=200)
    budget: int | None = Field(default=None, gt=0, le=10**12)
    category_id: str | None = None
    lang: Literal["ru", "uz", "en"] = "ru"
    explain: bool = True


def clean_text(value: str) -> str:
    return " ".join(value.split())


class SellerContactsIn(BaseModel):
    phone: str = Field(max_length=40)
    telegram: str = Field(default="", max_length=80)
    region: str = Field(min_length=1, max_length=40)
    address: str = Field(min_length=5, max_length=160)

    @field_validator("phone")
    @classmethod
    def uzbek_phone(cls, value):
        digits = re.sub(r"\D", "", value)
        digits = digits if digits.startswith("998") and len(digits) == 12 else f"998{digits}"
        # Код оператора с нуля не начинается: +998 00 … — только номер-образец в демо
        if not re.fullmatch(r"998[1-9]\d{8}", digits):
            raise ValueError("phone: +998 XX XXX-XX-XX")
        return f"+{digits}"

    @field_validator("telegram")
    @classmethod
    def telegram_name(cls, value):
        name = re.sub(r"^(https?://)?(t\.me/|telegram\.me/)?@?", "", value.strip(), flags=re.I).rstrip("/")
        if name and not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{4,31}", name):
            raise ValueError("telegram: @username")
        return name

    @field_validator("address")
    @classmethod
    def tidy_address(cls, value):
        return clean_text(value)


# Уменьшенное в браузере фото: data:image/jpeg;base64,… Размер проверяет decode_photo
PhotoData = Annotated[str, Field(max_length=1_200_000, pattern=r"^data:image/(jpeg|png|webp);base64,")]


class SellerApplyIn(SellerContactsIn):
    name: str = Field(min_length=2, max_length=50)
    categories: list[str] = Field(min_length=1, max_length=10)
    photo: PhotoData | None = None

    @field_validator("name")
    @classmethod
    def tidy_name(cls, value):
        value = clean_text(value)
        if len(value) < 2:
            raise ValueError("name")
        return value


class SellerOfferIn(BaseModel):
    price: int = Field(gt=0, le=10**10)
    in_stock: bool = True
    delivery: bool = False


class SuggestIn(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    category_id: str = Field(min_length=1, max_length=40)
    price: int = Field(gt=0, le=10**10)
    photo: PhotoData

    @field_validator("title")
    @classmethod
    def tidy_title(cls, value):
        return clean_text(value)


class SellerDecisionIn(BaseModel):
    decision: Literal["approved", "rejected", "paused"]
    note: str = Field(default="", max_length=300)


class SuggestionDecisionIn(BaseModel):
    decision: Literal["approved", "rejected"]
    note: str = Field(default="", max_length=300)
    brand: str = Field(default="", max_length=60)
    title_ru: str = Field(default="", max_length=120)
    title_uz: str = Field(default="", max_length=120)
    title_en: str = Field(default="", max_length=120)
    category_id: str = Field(default="", max_length=40)


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    region: str
    lang: str


class IntegrationInput(BaseModel):
    @field_validator("feed_url", "site_url", check_fields=False)
    @classmethod
    def valid_url(cls, value):
        value = value.strip()
        if value:
            parts = urlsplit(value)
            if parts.scheme not in ("http", "https") or not parts.hostname or parts.username or parts.password:
                raise ValueError("Use an http(s) URL without credentials")
        return value


class SaveIntegrationIn(IntegrationInput):
    platform_id: str
    api_key: str = Field(default="", max_length=2048)
    feed_url: str = Field(default="", max_length=2048)
    integration_type: Literal["api", "feed", "scraper"] = "api"
    sync_interval: int = Field(default=60, ge=5, le=1440)
    status: Literal["active", "paused", "error"] = "active"
    # Параметры партнёрской ссылки: "ключ=значение&…", {click_id} — номер перехода
    affiliate_params: str = Field(default="", max_length=500, pattern=r"^[A-Za-z0-9_.~{}=&%+-]*$")


class TestIntegrationIn(IntegrationInput):
    platform_id: str
    api_key: str = Field(default="", max_length=2048)
    feed_url: str = Field(default="", max_length=2048)
    integration_type: Literal["api", "feed", "scraper"] = "api"


class CreatePlatformIn(IntegrationInput):
    id: str = Field(min_length=2, max_length=30, pattern=r"^[a-z0-9][a-z0-9_-]*$")
    name: str = Field(min_length=2, max_length=50)
    color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    site_url: str = Field(default="", max_length=2048)
    integration_type: Literal["api", "feed", "scraper"] = "api"
    api_key: str = Field(default="", max_length=2048)
    feed_url: str = Field(default="", max_length=2048)
