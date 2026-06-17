import { env } from "../lib/env.js";

export class CartolaApiError extends Error {
  statusCode: number;
  url: string;
  authenticated: boolean;

  constructor(message: string, options: { statusCode: number; url: string; authenticated: boolean }) {
    super(message);
    this.name = "CartolaApiError";
    this.statusCode = options.statusCode;
    this.url = options.url;
    this.authenticated = options.authenticated;
  }
}

export type CartolaCopaMarketStatus = {
  rodada_atual: number;
  status_mercado: number;
  bola_rolando: boolean;
  mercado_pos_rodada: boolean;
  rodada_final: number;
  temporada: number;
  fechamento?: {
    dia: number;
    mes: number;
    ano: number;
    hora: number;
    minuto: number;
    timestamp: number;
  };
};

export type CartolaCopaTeamPayload = {
  time: {
    time_id: number;
    nome: string;
    nome_cartola: string;
    slug: string;
    url_escudo_png?: string | null;
    url_escudo_svg?: string | null;
  };
  pontos: number | null;
  rodada_atual: number;
  atletas?: Array<{
    atleta_id?: number;
    pontos_num?: number | null;
  }>;
  reservas?: Array<{
    atleta_id?: number;
    pontos_num?: number | null;
  }>;
  capitao_id?: number | null;
  reserva_luxo_id?: number | null;
};

type RawCartolaCopaTeamPayload = {
  time?: {
    time_id?: number;
    nome?: string;
    nome_cartola?: string;
    slug?: string;
    url_escudo_png?: string | null;
    url_escudo_svg?: string | null;
  };
  pontos?: number | null;
  rodada_atual?: number;
  atletas?: Array<{
    atleta_id?: number;
    pontos_num?: number | null;
  }>;
  reservas?: Array<{
    atleta_id?: number;
    pontos_num?: number | null;
  }>;
  capitao_id?: number | null;
  reserva_luxo_id?: number | null;
};

export type CartolaCopaLeaguePayload = {
  times: Array<{
    time_id?: number;
    nome?: string;
    nome_cartola?: string;
    slug?: string | null;
    url_escudo_png?: string | null;
    url_escudo_svg?: string | null;
    pontos?: {
      rodada?: number | string | null;
      campeonato?: number | string | null;
    } | null;
  }>;
};

export type CartolaCopaScoredAthletesPayload = {
  atletas?: Record<
    string,
    {
      pontuacao?: number | null;
      entrou_em_campo?: boolean | null;
    }
  >;
};

type RequestOptions = {
  authenticated?: boolean;
};

function buildAuthHeaders() {
  const headers: Record<string, string> = {
    Accept: "application/json"
  };

  if (env.cartolaAuthToken) {
    headers.Authorization = `Bearer ${env.cartolaAuthToken}`;
  }

  if (env.cartolaXGlbTag) {
    headers["X-GLB-Tag"] = env.cartolaXGlbTag;
  }

  if (env.cartolaXGlbApp) {
    headers["X-GLB-APP"] = env.cartolaXGlbApp;
  }

  if (env.cartolaXGlbAuth) {
    headers["X-GLB-Auth"] = env.cartolaXGlbAuth;
  }

  if (env.cartolaAuthCookie) {
    headers.Cookie = env.cartolaAuthCookie;
  }

  if (env.cartolaAuthReferer) {
    headers.Referer = env.cartolaAuthReferer;
  }

  if (env.cartolaAuthOrigin) {
    headers.Origin = env.cartolaAuthOrigin;
  }

  return headers;
}

async function requestJson<T>(url: string, options: RequestOptions = {}) {
  const response = await fetch(url, {
    headers: options.authenticated ? buildAuthHeaders() : { Accept: "application/json" }
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "mensagem" in payload
        ? String(payload.mensagem)
        : `HTTP_${response.status}`;

    throw new CartolaApiError(message, {
      statusCode: response.status,
      url,
      authenticated: Boolean(options.authenticated)
    });
  }

  return payload as T;
}

function normalizeTeamPayload(payload: RawCartolaCopaTeamPayload): CartolaCopaTeamPayload {
  if (!payload.time?.time_id || typeof payload.rodada_atual !== "number") {
    throw new Error("INVALID_CARTOLA_TEAM_PAYLOAD");
  }

  return {
    time: {
      time_id: payload.time.time_id,
      nome: payload.time.nome ?? "",
      nome_cartola: payload.time.nome_cartola ?? "",
      slug: payload.time.slug ?? "",
      url_escudo_png: payload.time.url_escudo_png ?? null,
      url_escudo_svg: payload.time.url_escudo_svg ?? null
    },
    pontos: payload.pontos ?? null,
    rodada_atual: payload.rodada_atual,
    atletas: payload.atletas ?? [],
    reservas: payload.reservas ?? [],
    capitao_id: payload.capitao_id ?? null,
    reserva_luxo_id: payload.reserva_luxo_id ?? null
  };
}

export async function fetchCartolaCopaMarketStatus() {
  return requestJson<CartolaCopaMarketStatus>("https://api.copa.cartola.globo.com/mercado/status");
}

export async function fetchCartolaCopaScoredAthletes() {
  return requestJson<CartolaCopaScoredAthletesPayload>(
    "https://api.copa.cartola.globo.com/atletas/pontuados"
  );
}

export async function fetchCartolaCopaCurrentTeam(teamId: number) {
  const payload = await requestJson<RawCartolaCopaTeamPayload>(
    `https://api.copa.cartola.globo.com/time/id/${teamId}`
  );
  return normalizeTeamPayload(payload);
}

export async function fetchCartolaCopaTeamByRound(teamId: number, roundNumber: number) {
  const payload = await requestJson<RawCartolaCopaTeamPayload>(
    `https://api.copa.cartola.globo.com/time/id/${teamId}/${roundNumber}`
  );
  return normalizeTeamPayload(payload);
}

function extractLeagueTimes(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    throw new Error("INVALID_CARTOLA_LEAGUE_PAYLOAD");
  }

  const directTimes = (payload as { times?: unknown }).times;
  if (Array.isArray(directTimes)) {
    return { times: directTimes } satisfies CartolaCopaLeaguePayload;
  }

  const nestedLeague = (payload as { liga?: { times?: unknown } }).liga?.times;
  if (Array.isArray(nestedLeague)) {
    return { times: nestedLeague } satisfies CartolaCopaLeaguePayload;
  }

  throw new Error("INVALID_CARTOLA_LEAGUE_PAYLOAD");
}

export async function fetchAuthenticatedCartolaCopaLeague(page = 1, orderBy = "campeonato") {
  if (!env.cartolaLeagueSlug) {
    throw new Error("MISSING_CARTOLA_LEAGUE_SLUG");
  }

  const payload = await requestJson<unknown>(
    `https://api.copa.cartola.globo.com/auth/liga/${env.cartolaLeagueSlug}?orderBy=${orderBy}&page=${page}`,
    { authenticated: true }
  );

  return extractLeagueTimes(payload);
}

export function explainCartolaCopaAuthRequirement(error: unknown) {
  const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";
  const normalizedMessage = message.normalize("NFD").replace(/\p{Diacritic}/gu, "");

  if (normalizedMessage === "Usuario nao autorizado") {
    return [
      "A API autenticada da liga da Copa ainda está recusando a sessão atual.",
      "O fluxo principal usa o Bearer token com os headers X-GLB capturados da requisição autenticada do navegador.",
      "Se a Globo passar a exigir sessão completa em algum momento, o Cookie também pode ser informado em CARTOLA_AUTH_COOKIE."
    ].join(" ");
  }

  if (message === "Expired") {
    return "A credencial autenticada da Copa expirou. Precisamos renovar o Bearer token autenticado usado na requisição.";
  }

  if (message === "MISSING_CARTOLA_LEAGUE_SLUG") {
    return "Defina CARTOLA_LEAGUE_SLUG para consultar a liga autenticada da Copa.";
  }

  return `Não foi possível autenticar na liga da Copa: ${message}.`;
}

export function summarizeCartolaError(error: unknown) {
  if (error instanceof CartolaApiError) {
    return {
      type: error.name,
      message: error.message,
      statusCode: error.statusCode,
      authenticated: error.authenticated,
      url: error.url
    };
  }

  if (error instanceof Error) {
    return {
      type: error.name,
      message: error.message,
      statusCode: null,
      authenticated: null,
      url: null
    };
  }

  return {
    type: "UnknownError",
    message: "UNKNOWN_ERROR",
    statusCode: null,
    authenticated: null,
    url: null
  };
}
