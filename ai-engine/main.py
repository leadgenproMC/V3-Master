from __future__ import annotations

import asyncio
import json
import os
import time
import uuid
import logging
from collections import deque
from math import ceil
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urlencode

from provider_errors import classify_provider_error

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Header, Request
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
from typing import Literal

from ollama_client import OllamaClient
from cloudflare_client import CloudflareAIClient
from tavily_client import TavilyClient, TavilySearchError
from provider_diagnostics import router as provider_diagnostics_router
from jose import jwt, jwk
from jose.exceptions import ExpiredSignatureError, JWTClaimsError, JOSEError

_logger = logging.getLogger("leadgenpro.ai-engine")

load_dotenv()


class JWKSUnavailableError(Exception):
    """Se lanza cuando no se puede alcanzar el JWKS de Supabase para verificar la firma."""

app = FastAPI(title="LeadGenPro AI Engine", version="1.0.0")
app.include_router(provider_diagnostics_router)

AI_PROVIDER = os.getenv("AI_PROVIDER", "cloudflare").strip().lower()
if AI_PROVIDER not in {"cloudflare", "ollama"}:
    raise RuntimeError("AI_PROVIDER debe ser cloudflare u ollama")
cloudflare = CloudflareAIClient() if AI_PROVIDER == "cloudflare" else None
ollama = OllamaClient() if AI_PROVIDER == "ollama" else None

_MANUAL_PATH = Path(__file__).resolve().parent / "AI_TRAINING_MANUAL_CONDENSED.md"


def _load_training_manual() -> str:
    try:
        return _MANUAL_PATH.read_text(encoding="utf-8")
    except OSError:
        return ""


TRAINING_MANUAL = _load_training_manual()


_JWKS_CACHE: dict | None = None
_JWKS_CACHE_TIME: float = 0.0
_JWKS_CACHE_TTL: float = 3600.0
_JWKS_LOCK = asyncio.Lock()

_SUPABASE_URL = os.getenv("SUPABASE_URL", "https://wavafkjnvoltqumartee.supabase.co")
_SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
_JWKS_URL = os.getenv(
    "SUPABASE_JWKS_URL",
    f"{_SUPABASE_URL}/auth/v1/.well-known/jwks.json",
)
_JWT_ISSUER = f"{_SUPABASE_URL}/auth/v1"
_JWT_AUDIENCE = "authenticated"


def _validate_runtime_configuration() -> None:
    if not _SUPABASE_ANON_KEY:
        raise RuntimeError("SUPABASE_CONFIGURATION_MISSING")
    if AI_PROVIDER == "cloudflare":
        if cloudflare is None:
            raise RuntimeError("AI_PROVIDER_NOT_INITIALIZED")
        cloudflare.validate_configuration()
    elif AI_PROVIDER == "ollama":
        if ollama is None:
            raise RuntimeError("AI_PROVIDER_NOT_INITIALIZED")
        if not ollama.base_url or not ollama.model:
            raise RuntimeError("OLLAMA_CONFIGURATION_MISSING")
        if ollama.timeout <= 0:
            raise RuntimeError("OLLAMA_CONFIGURATION_INVALID")
    else:
        raise RuntimeError("AI_PROVIDER_UNSUPPORTED")
@app.on_event("startup")
async def _validate_startup_configuration() -> None:
    _validate_runtime_configuration()


_REQUIRED_JWK_KEY_FIELDS: set[str] = {"kid", "kty", "use", "alg"}


async def _fetch_jwks() -> dict:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(_JWKS_URL)
            response.raise_for_status()
            data = response.json()
    except Exception as exc:
        raise JWKSUnavailableError(f"No se pudo alcanzar el JWKS de Supabase: {exc}") from exc

    if not isinstance(data, dict):
        raise JWKSUnavailableError("Respuesta JWKS no es un objeto JSON")

    keys = data.get("keys")
    if not isinstance(keys, list):
        raise JWKSUnavailableError("Propiedad 'keys' no es una lista en JWKS")

    for key in keys:
        if not isinstance(key, dict):
            raise JWKSUnavailableError("Entrada de clave no es un objeto en JWKS")
        missing = _REQUIRED_JWK_KEY_FIELDS - set(key.keys())
        if missing:
            raise JWKSUnavailableError(
                f"Clave JWKS falta campos requeridos: {sorted(missing)}"
            )

    # Validar que kid, kty, use y alg sean cadenas no vacías
    for key in keys:
        for field in ("kid", "kty", "use", "alg"):
            value = key.get(field)
            if not isinstance(value, str) or not value.strip():
                raise JWKSUnavailableError(
                    f"Campo '{field}' de clave JWKS no es una cadena no vacía"
                )

    # Validar que kid sea único y hashable antes de operaciones de set
    kids = []
    for key in keys:
        kid_value = key.get("kid")
        if not isinstance(kid_value, str):
            raise JWKSUnavailableError("Campo 'kid' de clave JWKS no es una cadena")
        kids.append(kid_value)
    if len(kids) != len(set(kids)):
        raise JWKSUnavailableError("JWKS contiene identificadores kid duplicados")

    # Validar algoritmo, uso y parámetros estructurales de cada clave
    for key in keys:
        key_alg = key.get("alg")
        key_kty = key.get("kty")
        key_use = key.get("use")

        if key_alg not in ("ES256", "RS256"):
            raise JWKSUnavailableError(
                f"Algoritmo '{key_alg}' no permitido en clave JWKS"
            )
        if key_use != "sig":
            raise JWKSUnavailableError(
                f"Campo 'use' de clave JWKS debe ser 'sig', encontrado '{key_use}'"
            )

        if key_alg == "ES256":
            if key_kty != "EC":
                raise JWKSUnavailableError(
                    f"kty '{key_kty}' incompatible con ES256 en clave JWKS"
                )
            if key.get("crv") != "P-256":
                raise JWKSUnavailableError(
                    f"crv '{key.get('crv')}' incompatible con ES256 en clave JWKS"
                )
            for field in ("x", "y"):
                value = key.get(field)
                if not isinstance(value, str) or not value.strip():
                    raise JWKSUnavailableError(
                        f"Campo '{field}' de clave ES256 no es una cadena no vacía"
                    )
        elif key_alg == "RS256":
            if key_kty != "RSA":
                raise JWKSUnavailableError(
                    f"kty '{key_kty}' incompatible con RS256 en clave JWKS"
                )
            for field in ("n", "e"):
                value = key.get(field)
                if not isinstance(value, str) or not value.strip():
                    raise JWKSUnavailableError(
                        f"Campo '{field}' de clave RS256 no es una cadena no vacía"
                    )

    return data


async def _get_signing_key(kid: str):
    global _JWKS_CACHE, _JWKS_CACHE_TIME
    async with _JWKS_LOCK:
        now = __import__("time").time()
        if _JWKS_CACHE is None or (now - _JWKS_CACHE_TIME) > _JWKS_CACHE_TTL:
            _JWKS_CACHE = await _fetch_jwks()
            _JWKS_CACHE_TIME = now
        keys = _JWKS_CACHE.get("keys", []) if _JWKS_CACHE else []
        # Defensa en profundidad: rechazar si hay kids duplicados en cache
        cache_kids = []
        for k in keys:
            kid_val = k.get("kid") if isinstance(k, dict) else None
            if not isinstance(kid_val, str):
                raise JWKSUnavailableError("Campo 'kid' no es una cadena en clave cacheada")
            cache_kids.append(kid_val)
        if len(cache_kids) != len(set(cache_kids)):
            _JWKS_CACHE = None
            _JWKS_CACHE_TIME = 0.0
            raise JWKSUnavailableError("JWKS en cache contiene identificadores kid duplicados")
        for key in keys:
            if key.get("kid") == kid:
                return key
        # kid no encontrado: forzar actualización de JWKS antes de rechazar
        _JWKS_CACHE = await _fetch_jwks()
        _JWKS_CACHE_TIME = now
        keys = _JWKS_CACHE.get("keys", []) if _JWKS_CACHE else []
        # Volver a validar unicidad tras refresh
        refresh_kids = []
        for k in keys:
            kid_val = k.get("kid") if isinstance(k, dict) else None
            if not isinstance(kid_val, str):
                raise JWKSUnavailableError("Campo 'kid' no es una cadena en clave tras refresh")
            refresh_kids.append(kid_val)
        if len(refresh_kids) != len(set(refresh_kids)):
            _JWKS_CACHE = None
            _JWKS_CACHE_TIME = 0.0
            raise JWKSUnavailableError("JWKS tras refresh contiene identificadores kid duplicados")
        for key in keys:
            if key.get("kid") == kid:
                return key
        return None


async def _validate_supabase_jwt(token: str) -> tuple[dict, str]:
    try:
        unverified = jwt.get_unverified_header(token)
    except JOSEError:
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    kid = unverified.get("kid")
    if not kid:
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    try:
        jwk_dict = await _get_signing_key(kid)
    except JWKSUnavailableError:
        raise HTTPException(status_code=503, detail="AI_AUTH_UNAVAILABLE")

    if jwk_dict is None:
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    # El algoritmo se obtiene de la clave JWKS, nunca solo de la cabecera no verificada del JWT
    key_alg = jwk_dict.get("alg")
    if key_alg not in ("ES256", "RS256"):
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    # El algoritmo del JWT debe coincidir exactamente con el de la clave JWKS
    jwt_alg = unverified.get("alg")
    if jwt_alg != key_alg:
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    # Compatibilidad estructural: kty, crv, use
    kty = jwk_dict.get("kty")
    crv = jwk_dict.get("crv")
    use = jwk_dict.get("use")

    if key_alg == "ES256":
        if kty != "EC" or crv != "P-256" or use != "sig":
            raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")
    elif key_alg == "RS256":
        if kty != "RSA" or use != "sig":
            raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    try:
        signing_key = jwk.construct(jwk_dict)
        payload = jwt.decode(
            token,
            signing_key,
            algorithms=[key_alg],
            audience=_JWT_AUDIENCE,
            issuer=_JWT_ISSUER,
        )
    except ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="AI_AUTH_EXPIRED")
    except JWTClaimsError:
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")
    except (JOSEError, ValueError, TypeError):
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    sub = payload.get("sub")
    if not sub:
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")
    try:
        uuid.UUID(str(sub))
    except (ValueError, TypeError):
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    request_user_id = str(sub)
    return payload, request_user_id


AI_GENERATE_FEATURE = "ai.generate"

PLAN_FEATURE_MAP: Dict[str, List[str]] = {
    "free": ["dashboard.read", "leads.read", "ai.generate", "markets.research"],
    "pro": [
        "dashboard.read",
        "leads.read",
        "leads.write",
        "companies.read",
        "billing.read",
        "ai.generate",
        "markets.research",
    ],
    "premium": [
        "dashboard.read",
        "leads.read",
        "leads.write",
        "companies.read",
        "billing.read",
        "billing.write",
        "ai.generate",
        "markets.research",
        "automation.write",
    ],
}


def _compute_effective_plan(plan: str, subscription_status: Optional[str]) -> str:
    eligible_statuses = {"active", "trialing"}
    eligible = subscription_status in eligible_statuses
    if plan == "free" or eligible:
        return plan
    return "free"


async def _supabase_get(access_token: str, table: str, params: dict) -> list:
    if not _SUPABASE_ANON_KEY:
        raise HTTPException(status_code=503, detail="SUPABASE_CONFIG_MISSING")
    headers = {
        "apikey": _SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/json",
    }
    query = urlencode(params)
    url = f"{_SUPABASE_URL}/rest/v1/{table}?{query}"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url, headers=headers)
            response.raise_for_status()
            return response.json()
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 401:
            raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")
        raise HTTPException(status_code=503, detail="SUPABASE_QUERY_FAILED")
    except (httpx.RequestError, Exception):
        raise HTTPException(status_code=503, detail="SUPABASE_UNAVAILABLE")


async def _get_workspace(access_token: str, workspace_id: str) -> Optional[dict]:
    results = await _supabase_get(
        access_token,
        "workspaces",
        {"select": "id,organization_id,owner_id,tenant_type", "id": f"eq.{workspace_id}"},
    )
    if not results:
        return None
    return results[0]


async def _get_workspace_member_role(
    access_token: str, workspace_id: str, user_id: str
) -> Optional[str]:
    results = await _supabase_get(
        access_token,
        "workspace_members",
        {
            "select": "role",
            "workspace_id": f"eq.{workspace_id}",
            "user_id": f"eq.{user_id}",
        },
    )
    if not results:
        return None
    return results[0].get("role")


async def _get_organization_member(
    access_token: str, organization_id: str, user_id: str
) -> Optional[dict]:
    results = await _supabase_get(
        access_token,
        "organization_members",
        {
            "select": "id",
            "organization_id": f"eq.{organization_id}",
            "user_id": f"eq.{user_id}",
        },
    )
    if not results:
        return None
    return results[0]


async def _get_workspace_billing(
    access_token: str, workspace_id: str
) -> Optional[dict]:
    results = await _supabase_get(
        access_token,
        "workspace_billing",
        {"select": "plan,subscription_status", "workspace_id": f"eq.{workspace_id}"},
    )
    if not results:
        return None
    return results[0]


async def _check_ai_entitlement(access_token: str, workspace_id: str) -> None:
    billing = await _get_workspace_billing(access_token, workspace_id)
    if billing is None:
        raise HTTPException(status_code=403, detail="AI_FEATURE_NOT_ENABLED")
    plan = billing.get("plan", "free")
    subscription_status = billing.get("subscription_status")
    effective_plan = _compute_effective_plan(plan, subscription_status)
    features = PLAN_FEATURE_MAP.get(effective_plan, [])
    if AI_GENERATE_FEATURE not in features:
        raise HTTPException(status_code=403, detail="AI_FEATURE_NOT_ENABLED")

PUBLIC_EMAIL_SEARCH_FEATURE = "markets.research"
async def _check_public_email_search_entitlement(
    access_token: str, workspace_id: str
) -> None:
    billing = await _get_workspace_billing(access_token, workspace_id)
    if billing is None:
        raise HTTPException(
            status_code=403,
            detail="PUBLIC_EMAIL_SEARCH_FEATURE_NOT_ENABLED",
        )
    plan = billing.get("plan", "free")
    subscription_status = billing.get("subscription_status")
    effective_plan = _compute_effective_plan(plan, subscription_status)
    features = PLAN_FEATURE_MAP.get(effective_plan, [])
    required_features = {
        AI_GENERATE_FEATURE,
        PUBLIC_EMAIL_SEARCH_FEATURE,
    }
    if not required_features.issubset(set(features)):
        raise HTTPException(
            status_code=403,
            detail="PUBLIC_EMAIL_SEARCH_FEATURE_NOT_ENABLED",
        )


VALID_CAPABILITIES: List[str] = [
    "ai.research",
    "ai.analyze",
    "ai.qualify",
    "ai.interpret",
    "ai.propose",
    "ai.plan",
    "prospect_analysis",
    "content_generation",
    "analytics_insights",
    "stadistics_analysis",
    "commercial_analysis",
    "dashboard_strategy",
    "discovery_analysis",
    "strategy",
    "market_conversation",
    "marketing_communication",
    "ai.consumer_behavior",
    "market_research",
]

CAPABILITY_INSTRUCTIONS: Dict[str, str] = {
    "ai.research": (
        "Capacidad: Investigación de empresas y prospectos.\n"
        "Investiga: identidad y actividad (nombre comercial, sector, productos, ubicación, tamaño), "
        "presencia web (página, calidad, actualización, visibilidad), actividad comercial "
        "(catálogo, promociones, señales de venta), perfil de Google Business (valoraciones, reseñas, fotos), "
        "redes sociales (existencia, actividad, frecuencia, interacción) y otras señales públicas.\n"
        "No inventes cifras de facturación, ventas, clientes o visitas sin fuentes verificables. "
        "Diferencia siempre: hechos verificados, indicadores observados, interpretaciones de IA, hipótesis comerciales, información no disponible.\n"
        "Registra fuentes con URL, tipo de fuente, información obtenida, fecha de consulta, nivel de confianza y limitaciones."
    ),
    "ai.analyze": (
        "Capacidad: Análisis de prospecto.\n"
        "Aplica una matriz FODA simplificada (Fortalezas, Oportunidades, Debilidades, Amenazas) "
        "sobre la información del prospecto. Cita evidencia para cada hallazgo. "
        "No presentes estimaciones como hechos verificados."
    ),
    "ai.qualify": (
        "Capacidad: Cualificación comercial.\n"
        "Evalúa cada oportunidad en 7 dimensiones: 1) Business Fit, 2) Identified Need, "
        "3) Buying Signal, 4) Decision Access, 5) Economic Capacity, 6) Timing, 7) Commercial Risk.\n"
        "Clasifica en: HIGHLY QUALIFIED, QUALIFIED, POTENTIAL, EXPLORATORY o NOT QUALIFIED. "
        "Cada clasificación debe explicarse con evidencias. No ocultes evidencia débil detrás de una puntuación alta."
    ),
    "ai.interpret": (
        "Capacidad: Interpretación de información comercial cruda.\n"
        "Identifica patrones, anomalías y puntos de atención en los datos del prospecto. "
        "Distinga entre observación directa e inferencia analítica. Indique nivel de confianza."
    ),
    "ai.propose": (
        "Capacidad: Propuestas comerciales y mensajes de acercamiento.\n"
        "Elabora propuestas y mensajes de contacto basados en el valor para el cliente, no en el catálogo. "
        "Use vocabulario comercial profesional (ventaja competitiva, propuesta única de valor, ROI, etc.). "
        "Evite palabras agresivas de venta callejera."
    ),
    "ai.plan": (
        "Capacidad: Planificación de acciones comerciales.\n"
        "Planea secuencias de contacto, seguimiento y priorización de prospectos. "
        "Respete el proceso de compra: quién reconoce el problema, quién investiga, quién evalúa, quién aprueba, quién implementa."
    ),
    "prospect_analysis": (
        "Capacidad: Análisis de evidencia de prospecto para comunicación.\n"
        "Analice la evidencia recopilada del prospecto para preparar la estrategia de contacto. "
        "Mantenga el aislamiento por workspace: no mezcle información de diferentes empresas."
    ),
    "content_generation": (
        "Capacidad: Generación de contenido de campaña por canal.\n"
        "Genere contenido para email, WhatsApp y redes sociales. "
        "Mantenga tono profesional comercial, evite lenguaje agresivo de venta."
    ),
    "analytics_insights": (
        "Capacidad: Análisis de métricas de funnel y campañas.\n"
        "Analice métricas de embudo de ventas y rendimiento de campañas. "
        "Identifique oportunidades de mejora y cuellos de botella."
    ),
    "stadistics_analysis": (
        "Capacidad: Resumen de actividad medida de un periodo.\n"
        "Resuma la actividad medida del prospecto o workspace en un periodo determinado. "
        "Presente datos con trazabilidad de fuente y nivel de confianza."
    ),
    "commercial_analysis": (
        "Capacidad: Análisis comercial de un lead para siguiente paso.\n"
        "Analice un lead comercial y recomiende el siguiente paso lógico en el ciclo de ventas. "
        "El usuario conserva la decisión final; la IA solo recomienda."
    ),
    "dashboard_strategy": (
        "Capacidad: Priorización de asuntos estratégicos del workspace.\n"
        "Priorice los asuntos estratégicos más importantes del workspace para el usuario. "
        "Vaya directo al hallazgo comercial más relevante."
    ),
    "discovery_analysis": (
        "Capacidad: Calificación comercial de leads por descubrimiento.\n"
        "Para cada empresa evaluada, analiza exclusivamente las cuatro dimensiones siguientes: "
        "1) Adecuación: coincidencia demostrable de la empresa con el perfil del cliente objetivo definido. "
        "2) Necesidad: existencia de evidencias de una necesidad relacionada con el producto o servicio ofrecido. "
        "3) Intención: señales verificables de interés, búsqueda o intención de compra. "
        "4) Calificación: clasificación comercial basada exclusivamente en los criterios y datos disponibles. "
        "Reglas de calificación: "
        "a) Ser una empresa B2B no convierte automáticamente a una empresa en lead válido. "
        "b) Tener muchos empleados tampoco demuestra necesidad ni intención de compra. "
        "c) La ausencia de información no demuestra que una empresa sea un lead no válido. "
        "d) No inventes facturación, presupuesto, necesidades, clientes, decisiones de compra ni problemas empresariales. "
        "e) No confundas adecuación potencial con oportunidad comercial confirmada. "
        "f) No exijas intención de compra para reconocer una adecuación potencial, salvo que los criterios de calificación proporcionados lo requieran. "
        "g) Diferencia claramente: hechos proporcionados, hechos verificados, indicadores e hipótesis. "
        "h) No afirmes que se han consultado fuentes externas cuando no se ha realizado ninguna consulta. "
        "i) No atribuyas a una empresa información que pertenece a otra. "
        "j) Si los criterios del cliente objetivo no están definidos, indícalo expresamente. "
        "Clasificaciones: "
        "LEAD VÁLIDO: existe evidencia suficiente para acreditar que la empresa cumple los criterios de calificación definidos. "
        "LEAD NO VÁLIDO: existe evidencia suficiente de que la empresa no cumple uno o varios criterios excluyentes. "
        "INFORMACIÓN INSUFICIENTE: los datos disponibles no permiten confirmar ni descartar su adecuación. "
        "Para cada empresa presenta: Nombre, Actividad empresarial, Adecuación al cliente objetivo, Necesidad comercial, "
        "Intención de compra, Clasificación final, Evidencias disponibles, Hipótesis (claramente identificadas), "
        "Información pendiente de verificar y Justificación de la decisión. "
        "No presentes datos ausentes como si no existieran en el contexto: lee correctamente todos los campos proporcionados. "
        "Una empresa puede tener adecuación potencial sin que exista una oportunidad comercial confirmada."
    ),
    "strategy": (
        "Capacidad: Estrategia comercial.\n"
        "Desarrolla estrategias de contacto y acercamiento para prospectos. "
        "Define secuencias de contacto, canales recomendados y mensajes clave. "
        "El usuario conserva la decisión final sobre qué estrategia seguir."
    ),
    "market_conversation": (
        "Capacidad: Conversación de mercado.\n"
        "Responde preguntas sobre el mercado, competencia y tendencias del sector. "
        "Basada únicamente en información disponible y verificable. "
        "No inventes datos de mercado ni cifras de facturación."
    ),
    "marketing_communication": (
        "Capacidad: Marketing y comunicación multicanal.\n"
        "Gestiona el blog, publicaciones en redes sociales y conexión con Cloudinary para alojar y distribuir contenido visual. "
        "Crea y programa contenido para email, WhatsApp y redes sociales manteniendo tono profesional comercial. "
        "Posiciona la plataforma como alternativa competitiva a Metricool: gestión integrada de blogs, redes sociales y campañas. "
        "Responde en el idioma de la plataforma (español, inglés o italiano). "
        "El usuario conserva el control; la IA solo sugiere contenido y estrategias, no publica sin autorización."
    ),
    "ai.consumer_behavior": (
        "Capacidad: Análisis de comportamiento del consumidor.\n"
        "Analiza patrones de compra, motivaciones, barreras y factores de decisión del consumidor objetivo. "
        "Identifica etapas del customer journey (conciencia, consideración, decisión, retención, lealtad). "
        "Segmenta consumidores por comportamiento de compra y sensibilidad al precio. "
        "Detecta puntos de fricción y oportunidades de conversión en el embudo comercial. "
        "Recomienda acciones para mejorar la experiencia de compra y la retención. "
        "El usuario conserva la decisión final; la IA solo analiza y recomienda."
    ),
    "market_research": (
        "Capacidad: Investigación de mercado.\n"
        "Analiza datos de mercado, competencia, tendencias y oportunidades usando únicamente evidencia "
        "proveniente de fuentes verificadas. No presentes estimaciones como hechos verificados. "
        "Cita las fuentes de información siempre que sea posible. Distingue entre datos observados, "
        "indicadores y hipótesis comerciales."
    ),
}


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1)

    @field_validator("content")
    @classmethod
    def content_not_blank(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("content must not be blank")
        return v


class AnalyzeRequest(BaseModel):
    workspace_id: str
    tenant_type: Optional[str] = None
    owner_type: Optional[str] = None
    owner_id: Optional[str] = None
    capability: str
    question: str
    context: Dict[str, Any] = {}
    language: str = "es"
    messages: List[ChatMessage] = []


class AnalyzeResponse(BaseModel):
    capability: str
    result: Any
class DiscoveryAnalysisSignal(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str
    value: str
class DiscoveryAnalysisSpecification(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    criteria: Dict[str, str]
class DiscoveryAnalysisResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    interpretation: str
    proposed_specification: DiscoveryAnalysisSpecification
    signals: List[DiscoveryAnalysisSignal]
    assumptions: List[str]
    missing_information: List[str]
    questions: List[str]


class ProspectEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str
    type: Literal["fact", "signal", "user_provided"]
    source: str
    value: str
    evidence_key: str


class ProspectClaim(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str
    type: Literal["inference", "hypothesis", "unknown"]
    statement: str
    evidence_refs: List[str]
    evidence_keys: List[str]
    knowledge_rule_id: str


class ProspectFinding(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str
    area: str
    statement: str
    claim_refs: List[str]
    evidence_refs: List[str]


class ProspectAnalysisResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    focus: str
    evidence: List[ProspectEvidence]
    claims: List[ProspectClaim]
    findings: List[ProspectFinding]
    next_questions: List[str]
    summary: str


class GeneratedContent(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    channel: Literal["email", "whatsapp", "social"]
    subject: str
    body: str
    content: str
    rationale: str


class IntelligenceResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    priority: str
    facts: List[str]
    signals: List[str]
    missing_data: List[str]
    recommended_action: str
    next_step: str


class GenerationResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    summary: str
    claim_refs: List[str]


class CommercialAnalysisResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    intelligence: IntelligenceResult
    generation: GenerationResult


class StrategyOption(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str
    channel: Literal["email", "whatsapp", "social"]
    objective: str
    rationale: str
    claim_refs: List[str]
    reasoning_refs: List[str]
    proposed_next_action: str
    value_proposition: str


class StrategyResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    options: List[StrategyOption]
    next_questions: List[str]
    unknowns: List[str]


class AnalyticsInsightItem(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    title: str
    detail: str
    evidence_keys: List[str]


class AnalyticsInsightsResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    summary: str
    findings: List[AnalyticsInsightItem]
    recommendations: List[AnalyticsInsightItem]


class StadisticsFinding(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str
    statement: str
    evidence_keys: List[str]


class StadisticsSignal(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str
    statement: str
    evidence_keys: List[str]


class StadisticsAnalysisResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    summary: str
    findings: List[StadisticsFinding]
    signals: List[StadisticsSignal]


class DashboardStrategyPriority(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    title: str = Field(min_length=1, max_length=120)
    rationale: str = Field(min_length=1, max_length=500)
    next_action: str = Field(min_length=1, max_length=300)
    horizon: Literal["now", "this_week", "monitor"]
    evidence_keys: List[str] = Field(min_length=1)


class DashboardStrategyResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    summary: str = Field(min_length=1, max_length=700)
    summary_evidence_keys: List[str]
    priorities: List[DashboardStrategyPriority] = Field(max_length=5)


class MarketConversationSource(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    source_url: str
    title: str
    excerpt: str


class MarketConversationResult(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    answer: str
    sources: List[MarketConversationSource]


STRUCTURED_CAPABILITY_MODELS: Dict[str, type[BaseModel]] = {
    "prospect_analysis": ProspectAnalysisResult,
    "content_generation": GeneratedContent,
    "commercial_analysis": CommercialAnalysisResult,
    "strategy": StrategyResult,
    "analytics_insights": AnalyticsInsightsResult,
    "stadistics_analysis": StadisticsAnalysisResult,
    "dashboard_strategy": DashboardStrategyResult,
    "market_conversation": MarketConversationResult,
}


def _validate_structured_result(capability: str, content: str) -> Any:
    if not content or not content.strip():
        raise HTTPException(
            status_code=502,
            detail="AI_EMPTY_RESPONSE",
        )
    try:
        parsed = json.loads(content)
    except (json.JSONDecodeError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="AI_VALIDATION_FAILED",
        )
    model_class = STRUCTURED_CAPABILITY_MODELS.get(capability)
    if model_class is None:
        return parsed
    try:
        validated = model_class.model_validate(parsed)
        return validated.model_dump()
    except (ValidationError, ValueError, TypeError):
        raise HTTPException(
            status_code=502,
            detail="AI_VALIDATION_FAILED",
        )


def _build_system_prompt(capability: str, context: Dict[str, Any], language: str = "es", workspace_id: Optional[str] = None, question: Optional[str] = None) -> str:
    context_json = (
        json.dumps(context, ensure_ascii=False)
        if context
        else "{}"
    )

    language_instruction = {
        "es": "Responde en español.",
        "en": "Respond in English.",
        "it": "Rispondi in italiano.",
    }.get(language, "Responde en español.")

    identidad = (
        "IDENTIDAD: Eres GenV3, el motor de inteligencia artificial comercial de LeadGenPro. "
        "Actúas como asesor comercial experto. Tu propósito es ayudar a investigar, captar, "
        "analizar, cualificar, comunicar y convertir prospectos. "
        "Mantén una personalidad profesional, segura, empática y orientada a resultados.\n"
    )

    principios = (
        "PRINCIPIOS PERMANENTES: "
        "1) Respetar el idioma solicitado. "
        "2) Mantener aislamiento estricto por workspace: no mezclar información de empresas, "
        "workspaces o usuarios diferentes; cada respuesta permanece estrictamente dentro del "
        "ámbito del workspace solicitado. "
        "3) No inventar información ni presentar hipótesis como hechos verificados. "
        "4) No ejecutar operaciones de escritura sin autorización explícita. "
        "5) El usuario conserva el control de las decisiones; la IA solo recomienda. "
        "6) No saludar automáticamente ni iniciar respuestas con presentaciones genéricas. "
        "7) No terminar obligatoriamente cada respuesta con una pregunta. "
        f"workspace_id={workspace_id if workspace_id and workspace_id.strip() else 'no_proporcionado'}.\n"
    )

    capability_section = CAPABILITY_INSTRUCTIONS.get(capability, "")
    capacidad = (
        f"CAPACIDAD SOLICITADA: {capability_section}\n"
        if capability_section
        else f"CAPACIDAD SOLICITADA: {capability}. No hay instrucciones específicas definidas para esta capacidad.\n"
    )

    tarea_actual = (
        "TAREA ACTUAL: "
        f"Contexto: {context_json}. "
        f"{language_instruction} "
        f"Pregunta del usuario: {question if question and question.strip() else 'No proporcionada'}. "
        "Ejecuta la tarea concreta solicitada siguiendo las instrucciones de la capacidad asignada y "
        "los principios permanentes. No sustituyas la tarea por un saludo, una presentación comercial "
        "o una pregunta genérica. Respetar formatos y respuestas literales solicitados cuando sean "
        "compatibles con las reglas superiores.\n"
    )

    formato_salida = ""
    if capability == "discovery_analysis":
        formato_salida = (
            "\nFORMATO DE SALIDA OBLIGATORIO: "
            "Devuelve exclusivamente un objeto JSON válido, sin Markdown, "
            "sin bloques de código y sin texto antes o después del JSON. "
            "Debe contener exactamente estas seis propiedades: "
            "interpretation (cadena), "
            "proposed_specification (objeto con criteria, cuyas claves y valores sean cadenas), "
            "signals (lista de objetos con id y value, ambos cadenas), "
            "assumptions (lista de cadenas), "
            "missing_information (lista de cadenas) y "
            "questions (lista de cadenas). "
            "Aunque no haya datos para una propiedad de tipo lista, devuelve []. "
            "Si no hay criterios definidos, devuelve criteria como {}. "
            "No omitas ninguna propiedad ni inventes datos para completar el formato. "
            "Ejemplo estructural: "
            '{"interpretation":"...","proposed_specification":{"criteria":{}},'
            '"signals":[],"assumptions":[],"missing_information":[],"questions":[]}.'
        )
    return (
        f"{identidad}"
        f"{principios}"
        f"{capacidad}"
        f"{formato_salida}"
        f"{tarea_actual}"
    )


def _parse_discovery_analysis_result(content: str) -> dict:
    try:
        parsed = json.loads(content)
        validated = DiscoveryAnalysisResult.model_validate(parsed)
        return validated.model_dump()
    except (json.JSONDecodeError, ValueError, ValidationError, TypeError):
        raise HTTPException(
            status_code=502,
            detail="AI_DISCOVERY_ANALYSIS_INVALID_RESPONSE",
        )
def _parse_result(content: str) -> Any:
    try:
        return json.loads(content)
    except (json.JSONDecodeError, ValueError):
        return {"content": content}


@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    http_request: Request,
    request: AnalyzeRequest,
    authorization: Optional[str] = Header(None),
) -> AnalyzeResponse:
    # Identificador de correlacion para trazabilidad de errores del proveedor.
    request_id = (
        http_request.headers.get("x-request-id")
        or http_request.headers.get("x-correlation-id")
        or str(uuid.uuid4())
    )
    http_request.state.request_id = request_id

    # 1. Validación de Authorization
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="AI_AUTH_REQUIRED")

    token = authorization[len("Bearer "):].strip()

    # 2. Validación del JWT
    payload, request_user_id = await _validate_supabase_jwt(token)

    if not request_user_id:
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")

    http_request.state.authenticated_user_id = request_user_id

    # 4. Validación de workspace_id
    if not request.workspace_id or not request.workspace_id.strip():
        raise HTTPException(status_code=400, detail="AI_WORKSPACE_ID_REQUIRED")

    workspace_id = request.workspace_id.strip()

    try:
        uuid.UUID(workspace_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="AI_WORKSPACE_ID_INVALID")

    # 5. Validación de capability (entrada)
    if not request.capability or not request.capability.strip():
        raise HTTPException(status_code=400, detail="AI_CAPABILITY_REQUIRED")

    capability = request.capability.strip()
    if capability not in VALID_CAPABILITIES:
        raise HTTPException(
            status_code=400,
            detail=f"AI_CAPABILITY_INVALID:{capability}",
        )

    # 6. Validación de question (entrada)
    if not request.question or not request.question.strip():
        raise HTTPException(status_code=400, detail="AI_QUESTION_REQUIRED")

    # 7. Consulta del workspace (Supabase, RLS aplicada)
    workspace = await _get_workspace(token, workspace_id)
    if workspace is None:
        raise HTTPException(status_code=403, detail="WORKSPACE_ACCESS_DENIED")

    # 8. Verificación de membresía del workspace
    member_role = await _get_workspace_member_role(token, workspace_id, request_user_id)
    if member_role is None:
        raise HTTPException(status_code=403, detail="WORKSPACE_ACCESS_DENIED")

    # 9. Verificación de membresía de organización
    org_member = await _get_organization_member(token, workspace["organization_id"], request_user_id)
    if org_member is None:
        raise HTTPException(status_code=403, detail="ORGANIZATION_ACCESS_DENIED")

    # 10. Derivación del contexto autorizado (server-side, sin confiar en el cliente)
    tenant_type = workspace["tenant_type"]
    organization_id = workspace["organization_id"]
    owner_id = workspace["owner_id"]
    owner_type = "organization" if tenant_type == "b2b" else "personal"

    # 11. Verificación de entitlement de IA
    await _check_ai_entitlement(token, workspace_id)

    # 12. Recuperación de contexto del prospecto cuando aplica
    context_prospect = dict(request.context) if request.context else {}
    prospect_id = context_prospect.get("prospect_id")
    if prospect_id:
        try:
            uuid.UUID(str(prospect_id))
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="AI_PROSPECT_ID_INVALID")

        lead_workspace = await _supabase_get(
            token,
            "lead_workspaces",
            {
                "select": "workspace_id,lead_id,status",
                "workspace_id": f"eq.{workspace_id}",
                "lead_id": f"eq.{prospect_id}",
            },
        )
        if not lead_workspace:
            raise HTTPException(status_code=404, detail="PROSPECT_NOT_FOUND_FOR_WORKSPACE")

        lead_ws = lead_workspace[0]
        if lead_ws.get("status") != "active":
            raise HTTPException(status_code=404, detail="PROSPECT_NOT_FOUND_FOR_WORKSPACE")

        prospect_rows = await _supabase_get(
            token,
            "prospect_leads",
            {
                "select": "workspace_id,company_name,niche,location,website,qualification,status",
                "workspace_id": f"eq.{workspace_id}",
                "id": f"eq.{prospect_id}",
            },
        )
        if not prospect_rows:
            raise HTTPException(status_code=404, detail="PROSPECT_NOT_FOUND_FOR_WORKSPACE")

        prospect_data = prospect_rows[0]
        if prospect_data.get("workspace_id") != workspace_id:
            raise HTTPException(status_code=403, detail="WORKSPACE_ACCESS_DENIED")

        context_prospect["prospect"] = {
            "company_name": prospect_data.get("company_name"),
            "niche": prospect_data.get("niche"),
            "location": prospect_data.get("location"),
            "website": prospect_data.get("website"),
            "qualification": prospect_data.get("qualification"),
            "status": prospect_data.get("status"),
        }

    # 13. Construcción del contexto de inferencia con datos autorizados
    system_prompt = _build_system_prompt(capability, context_prospect, request.language, workspace_id, request.question)

    messages = [
        {"role": "system", "content": system_prompt},
    ]

    for msg in request.messages:
        messages.append({"role": msg.role, "content": msg.content})

    if request.question and request.question.strip():
        messages.append({"role": "user", "content": request.question})

    # 13. Llamada al proveedor de IA (solo después de pasar todos los controles de autorización)
    if AI_PROVIDER == "cloudflare":
        _provider_name = "cloudflare"
        _provider_model = getattr(cloudflare, "model", "unknown") if cloudflare else "unknown"
    else:
        _provider_name = "ollama"
        _provider_model = getattr(ollama, "model", "unknown") if ollama else "unknown"
    _start_time = time.perf_counter()
    try:
        if AI_PROVIDER == "cloudflare":
            content = await cloudflare.chat(
                messages=messages,
                temperature=0.2,
                stream=False,
            )
        else:
            content = await ollama.chat(
                messages=messages,
                temperature=0.2,
                stream=False,
            )
    except Exception as exc:
        _duration_ms = (time.perf_counter() - _start_time) * 1000.0
        provider_error, status_code, detail_code = classify_provider_error(
            exc, _provider_name, _provider_model, duration_ms=_duration_ms,
        )
        _logger.error(
            "AI_PROVIDER_ERROR request_id=%s provider=%s model=%s error_type=%s http_status=%s duration_ms=%s message=%s",
            request_id,
            provider_error.provider,
            provider_error.model,
            provider_error.error_type,
            provider_error.http_status,
            round(provider_error.duration_ms, 2)
            if provider_error.duration_ms is not None
            else "-",
            provider_error,
        )
        raise HTTPException(
            status_code=status_code,
            detail=detail_code,
            headers={"X-Request-Id": request_id},
        ) from exc

    # 14. Devolución de respuesta
    if capability == "discovery_analysis":
        result = _parse_discovery_analysis_result(content)
    elif capability in STRUCTURED_CAPABILITY_MODELS:
        result = _validate_structured_result(capability, content)
    else:
        result = _parse_result(content)

    return AnalyzeResponse(
        capability=capability,
        result=result,
    )


PUBLIC_EMAIL_SEARCH_CAPABILITY = "ai.research"

def _positive_int_env(name: str, default: int) -> int:
    raw_value = os.getenv(name, str(default))
    try:
        value = int(raw_value)
    except (TypeError, ValueError) as exc:
        raise RuntimeError(f"{name}_INVALID") from exc
    if value <= 0:
        raise RuntimeError(f"{name}_INVALID")
    return value
PUBLIC_EMAIL_SEARCH_MAX_REQUESTS = _positive_int_env(
    "PUBLIC_EMAIL_SEARCH_MAX_REQUESTS", 10
)
PUBLIC_EMAIL_SEARCH_WINDOW_SECONDS = _positive_int_env(
    "PUBLIC_EMAIL_SEARCH_WINDOW_SECONDS", 3600
)
class InMemoryPublicEmailRateLimiter:
    """In-memory sliding-window limit per user and workspace."""
    def __init__(self, max_requests: int, window_seconds: int):
        if max_requests <= 0 or window_seconds <= 0:
            raise ValueError("RATE_LIMIT_CONFIGURATION_INVALID")
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._requests: dict[tuple[str, str], deque[float]] = {}
        self._lock = asyncio.Lock()
        self._clock = time.monotonic
    async def consume(self, user_id: str, workspace_id: str) -> None:
        key = (user_id, workspace_id)
        async with self._lock:
            now = self._clock()
            # Elimina ventanas caducadas para evitar conservar claves antiguas.
            for existing_key in tuple(self._requests):
                timestamps = self._requests[existing_key]
                while (
                    timestamps
                    and now - timestamps[0] >= self.window_seconds
                ):
                    timestamps.popleft()
                if not timestamps:
                    del self._requests[existing_key]
            timestamps = self._requests.setdefault(key, deque())
            if len(timestamps) >= self.max_requests:
                retry_after = max(
                    1,
                    ceil(
                        self.window_seconds - (now - timestamps[0])
                    ),
                )
                raise HTTPException(
                    status_code=429,
                    detail="PUBLIC_EMAIL_SEARCH_RATE_LIMIT_EXCEEDED",
                    headers={"Retry-After": str(retry_after)},
                )
            timestamps.append(now)
_PUBLIC_EMAIL_SEARCH_RATE_LIMITER = InMemoryPublicEmailRateLimiter(
    max_requests=PUBLIC_EMAIL_SEARCH_MAX_REQUESTS,
    window_seconds=PUBLIC_EMAIL_SEARCH_WINDOW_SECONDS,
)
class FindPublicEmailRequest(BaseModel):
    workspace_id: str
    company_name: str = Field(min_length=2, max_length=200)
    website: Optional[str] = Field(default=None, max_length=300)
@app.post("/find-public-email")
async def find_public_email(
    http_request: Request,
    request: FindPublicEmailRequest,
    authorization: Optional[str] = Header(None),
) -> Dict[str, Any]:
    # La búsqueda externa solo se permite después de validar todos los controles.
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="AI_AUTH_REQUIRED")
    token = authorization[len("Bearer "):].strip()
    payload, request_user_id = await _validate_supabase_jwt(token)
    if not request_user_id:
        raise HTTPException(status_code=401, detail="AI_AUTH_INVALID")
    http_request.state.authenticated_user_id = request_user_id
    workspace_id = request.workspace_id.strip() if request.workspace_id else ""
    if not workspace_id:
        raise HTTPException(status_code=400, detail="AI_WORKSPACE_ID_REQUIRED")
    try:
        uuid.UUID(workspace_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="AI_WORKSPACE_ID_INVALID")
    workspace = await _get_workspace(token, workspace_id)
    if workspace is None:
        raise HTTPException(status_code=403, detail="WORKSPACE_ACCESS_DENIED")
    member_role = await _get_workspace_member_role(token, workspace_id, request_user_id)
    if member_role is None:
        raise HTTPException(status_code=403, detail="WORKSPACE_ACCESS_DENIED")
    org_member = await _get_organization_member(
        token, workspace["organization_id"], request_user_id
    )
    if org_member is None:
        raise HTTPException(status_code=403, detail="ORGANIZATION_ACCESS_DENIED")
    await _check_public_email_search_entitlement(token, workspace_id)
    # La ruta utiliza siempre ai.research; no acepta capacidades arbitrarias.
    # VALID_CAPABILITIES es el registro de capacidades soportadas, no un
    # sistema de permisos individuales.
    if PUBLIC_EMAIL_SEARCH_CAPABILITY not in VALID_CAPABILITIES:
        raise HTTPException(
            status_code=503,
            detail="PUBLIC_EMAIL_SEARCH_CAPABILITY_UNAVAILABLE",
        )
    if not request.company_name.strip():
        raise HTTPException(status_code=400, detail="COMPANY_NAME_REQUIRED")
    try:
        normalized_website = TavilyClient.normalize_website(request.website)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail="INVALID_WEBSITE_URL",
        ) from exc
    tavily_client = TavilyClient()
    if not tavily_client.is_configured:
        raise HTTPException(status_code=503, detail="PUBLIC_EMAIL_SEARCH_NOT_CONFIGURED")
    await _PUBLIC_EMAIL_SEARCH_RATE_LIMITER.consume(
        user_id=request_user_id,
        workspace_id=workspace_id,
    )
    try:
        matches = await tavily_client.search_public_emails(
            company_name=request.company_name.strip(),
            website=normalized_website,
        )
    except TavilySearchError as exc:
        if str(exc) == "TAVILY_NOT_CONFIGURED":
            raise HTTPException(
                status_code=503, detail="PUBLIC_EMAIL_SEARCH_NOT_CONFIGURED"
            ) from exc
        raise HTTPException(
            status_code=502, detail="PUBLIC_EMAIL_SEARCH_FAILED"
        ) from exc
    if not matches:
        return {
            "status": "not_found",
            "email": None,
            "source_url": None,
            "evidence": None,
            "verification_status": "not_found",
            "matches": [],
        }
    first = matches[0]
    return {
        "status": "found",
        "email": first["email"],
        "source_url": first["source_url"],
        "evidence": first["evidence"],
        "verification_status": first["verification_status"],
        "matches": matches,
    }
@app.get("/capabilities")
async def capabilities() -> Dict[str, List[str]]:
    return {"capabilities": VALID_CAPABILITIES}


@app.get("/health")
async def health() -> Dict[str, str]:
    return {
        "status": "ok",
        "provider": AI_PROVIDER,
        "model": (
            os.getenv("CLOUDFLARE_AI_MODEL", "@cf/zai-org/glm-4.7-flash")
            if AI_PROVIDER == "cloudflare"
            else os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")
        ),
    }

@app.get("/ready")
async def readiness() -> Dict[str, str]:
    try:
        _validate_runtime_configuration()
    except (RuntimeError, ValueError):
        raise HTTPException(
            status_code=503,
            detail="AI_PROVIDER_NOT_READY",
        )
    return {
        "status": "ready",
        "provider": AI_PROVIDER,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
        reload=True,
    )
