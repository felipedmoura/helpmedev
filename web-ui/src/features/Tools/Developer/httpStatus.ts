import type { Locale } from '_enums/Locale';

export interface HttpStatusEntry {
  code: number;
  /** Standard reason phrase (RFC 9110); the same in every language. */
  name: string;
  meaning: Record<Locale, string>;
}

const s = (code: number, name: string, en: string, pt: string, es: string, fr: string): HttpStatusEntry => ({
  code,
  name,
  meaning: { en, pt, es, fr },
});

export const httpStatuses: readonly HttpStatusEntry[] = [
  s(
    100,
    'Continue',
    'The client may continue with the request body.',
    'O cliente pode continuar enviando o corpo da requisição.',
    'El cliente puede continuar con el cuerpo de la petición.',
    'Le client peut poursuivre l’envoi du corps de la requête.',
  ),
  s(
    101,
    'Switching Protocols',
    'The server is switching protocols as requested (e.g. WebSocket).',
    'O servidor está trocando de protocolo, como pedido (ex.: WebSocket).',
    'El servidor cambia de protocolo como se pidió (p. ej. WebSocket).',
    'Le serveur change de protocole comme demandé (ex. WebSocket).',
  ),
  s(
    200,
    'OK',
    'The request succeeded.',
    'A requisição foi bem-sucedida.',
    'La petición tuvo éxito.',
    'La requête a réussi.',
  ),
  s(
    201,
    'Created',
    'A new resource was created; Location usually points to it.',
    'Um novo recurso foi criado; Location normalmente aponta para ele.',
    'Se creó un recurso nuevo; Location suele apuntar a él.',
    'Une nouvelle ressource a été créée ; Location y pointe en général.',
  ),
  s(
    202,
    'Accepted',
    'Accepted for processing, but not finished yet (async work).',
    'Aceita para processamento, mas ainda não concluída (trabalho assíncrono).',
    'Aceptada para procesar, pero aún no terminada (trabajo asíncrono).',
    'Acceptée pour traitement, mais pas encore terminée (travail asynchrone).',
  ),
  s(
    204,
    'No Content',
    'Success with no body (common for DELETE and PUT).',
    'Sucesso sem corpo (comum em DELETE e PUT).',
    'Éxito sin cuerpo (común en DELETE y PUT).',
    'Succès sans corps (courant pour DELETE et PUT).',
  ),
  s(
    206,
    'Partial Content',
    'Only the requested byte range is returned.',
    'Apenas a faixa de bytes pedida é retornada.',
    'Solo se devuelve el rango de bytes pedido.',
    'Seule la plage d’octets demandée est renvoyée.',
  ),
  s(
    301,
    'Moved Permanently',
    'The resource has a new permanent URL; clients and search engines should update.',
    'O recurso tem uma nova URL permanente; clientes e buscadores devem atualizar.',
    'El recurso tiene una nueva URL permanente; clientes y buscadores deben actualizar.',
    'La ressource a une nouvelle URL permanente ; clients et moteurs doivent se mettre à jour.',
  ),
  s(
    302,
    'Found',
    'Temporary redirect; the original URL stays valid.',
    'Redirecionamento temporário; a URL original continua válida.',
    'Redirección temporal; la URL original sigue siendo válida.',
    'Redirection temporaire ; l’URL d’origine reste valide.',
  ),
  s(
    303,
    'See Other',
    'Redirect to another URL with GET (typically after a POST).',
    'Redireciona para outra URL com GET (tipicamente após um POST).',
    'Redirige a otra URL con GET (típicamente tras un POST).',
    'Redirige vers une autre URL en GET (typiquement après un POST).',
  ),
  s(
    304,
    'Not Modified',
    'The cached copy is still valid; no body is sent.',
    'A cópia em cache continua válida; nenhum corpo é enviado.',
    'La copia en caché sigue siendo válida; no se envía cuerpo.',
    'La copie en cache est toujours valide ; aucun corps n’est envoyé.',
  ),
  s(
    307,
    'Temporary Redirect',
    'Temporary redirect that keeps the HTTP method and body.',
    'Redirecionamento temporário que mantém método e corpo.',
    'Redirección temporal que mantiene método y cuerpo.',
    'Redirection temporaire qui conserve la méthode et le corps.',
  ),
  s(
    308,
    'Permanent Redirect',
    'Permanent redirect that keeps the HTTP method and body.',
    'Redirecionamento permanente que mantém método e corpo.',
    'Redirección permanente que mantiene método y cuerpo.',
    'Redirection permanente qui conserve la méthode et le corps.',
  ),
  s(
    400,
    'Bad Request',
    'The server cannot process the request because it is malformed.',
    'O servidor não consegue processar a requisição por estar malformada.',
    'El servidor no puede procesar la petición por estar mal formada.',
    'Le serveur ne peut pas traiter la requête, qui est mal formée.',
  ),
  s(
    401,
    'Unauthorized',
    'Authentication is required or has failed.',
    'É necessária autenticação, ou ela falhou.',
    'Se requiere autenticación o ha fallado.',
    'Une authentification est requise ou a échoué.',
  ),
  s(
    403,
    'Forbidden',
    'Authenticated, but not allowed to access this resource.',
    'Autenticado, mas sem permissão para acessar este recurso.',
    'Autenticado, pero sin permiso para acceder a este recurso.',
    'Authentifié, mais non autorisé à accéder à cette ressource.',
  ),
  s(
    404,
    'Not Found',
    'The resource does not exist (or is hidden).',
    'O recurso não existe (ou está oculto).',
    'El recurso no existe (o está oculto).',
    'La ressource n’existe pas (ou est masquée).',
  ),
  s(
    405,
    'Method Not Allowed',
    'The method is not supported for this resource; see Allow.',
    'O método não é suportado para este recurso; veja Allow.',
    'El método no es compatible con este recurso; ver Allow.',
    'La méthode n’est pas prise en charge pour cette ressource ; voir Allow.',
  ),
  s(
    406,
    'Not Acceptable',
    'No representation matches the Accept headers.',
    'Nenhuma representação atende aos cabeçalhos Accept.',
    'Ninguna representación cumple las cabeceras Accept.',
    'Aucune représentation ne correspond aux en-têtes Accept.',
  ),
  s(
    408,
    'Request Timeout',
    'The server timed out waiting for the request.',
    'O servidor expirou esperando a requisição.',
    'El servidor agotó el tiempo esperando la petición.',
    'Le serveur a expiré en attendant la requête.',
  ),
  s(
    409,
    'Conflict',
    'The request conflicts with the current state (e.g. edit conflict, duplicate).',
    'A requisição conflita com o estado atual (ex.: conflito de edição, duplicidade).',
    'La petición entra en conflicto con el estado actual (p. ej. edición, duplicado).',
    'La requête entre en conflit avec l’état actuel (ex. édition, doublon).',
  ),
  s(
    410,
    'Gone',
    'The resource existed but was permanently removed.',
    'O recurso existiu, mas foi removido permanentemente.',
    'El recurso existió, pero se eliminó de forma permanente.',
    'La ressource a existé mais a été supprimée définitivement.',
  ),
  s(
    413,
    'Content Too Large',
    'The request body exceeds the server’s limit.',
    'O corpo da requisição excede o limite do servidor.',
    'El cuerpo de la petición supera el límite del servidor.',
    'Le corps de la requête dépasse la limite du serveur.',
  ),
  s(
    415,
    'Unsupported Media Type',
    'The Content-Type of the body is not supported.',
    'O Content-Type do corpo não é suportado.',
    'El Content-Type del cuerpo no es compatible.',
    'Le Content-Type du corps n’est pas pris en charge.',
  ),
  s(
    418,
    "I'm a teapot",
    'An April Fools’ joke from RFC 2324; some APIs use it to reject bots.',
    'Piada de 1º de abril da RFC 2324; algumas APIs usam para recusar bots.',
    'Broma del 1 de abril de la RFC 2324; algunas APIs la usan para rechazar bots.',
    'Poisson d’avril de la RFC 2324 ; certaines API l’utilisent pour refuser des bots.',
  ),
  s(
    422,
    'Unprocessable Content',
    'Well-formed, but semantically invalid (typical for validation errors).',
    'Bem formada, mas semanticamente inválida (típico de erros de validação).',
    'Bien formada, pero semánticamente inválida (típico de errores de validación).',
    'Bien formée mais sémantiquement invalide (typique des erreurs de validation).',
  ),
  s(
    425,
    'Too Early',
    'The server will not risk processing a replayable request.',
    'O servidor não arrisca processar uma requisição que pode ser repetida.',
    'El servidor no arriesga procesar una petición repetible.',
    'Le serveur refuse de traiter une requête rejouable.',
  ),
  s(
    428,
    'Precondition Required',
    'The request must be conditional (If-Match) to avoid lost updates.',
    'A requisição precisa ser condicional (If-Match) para evitar perda de atualização.',
    'La petición debe ser condicional (If-Match) para evitar pérdidas.',
    'La requête doit être conditionnelle (If-Match) pour éviter les pertes.',
  ),
  s(
    429,
    'Too Many Requests',
    'Rate limit exceeded; check Retry-After.',
    'Limite de requisições excedido; veja Retry-After.',
    'Límite de peticiones superado; revisa Retry-After.',
    'Limite de requêtes dépassée ; voir Retry-After.',
  ),
  s(
    451,
    'Unavailable For Legal Reasons',
    'Blocked for legal reasons (censorship, court order).',
    'Bloqueado por razões legais (censura, ordem judicial).',
    'Bloqueado por razones legales (censura, orden judicial).',
    'Bloqué pour raisons légales (censure, décision de justice).',
  ),
  s(
    500,
    'Internal Server Error',
    'Generic server failure; look at the server logs.',
    'Falha genérica do servidor; consulte os logs do servidor.',
    'Fallo genérico del servidor; revisa los logs del servidor.',
    'Défaillance générique du serveur ; consultez les journaux du serveur.',
  ),
  s(
    501,
    'Not Implemented',
    'The server does not support the requested functionality.',
    'O servidor não suporta a funcionalidade pedida.',
    'El servidor no admite la funcionalidad pedida.',
    'Le serveur ne prend pas en charge la fonctionnalité demandée.',
  ),
  s(
    502,
    'Bad Gateway',
    'A gateway or proxy got an invalid response from the upstream server.',
    'Um gateway ou proxy recebeu resposta inválida do servidor de origem.',
    'Un gateway o proxy recibió una respuesta inválida del servidor de origen.',
    'Une passerelle ou un proxy a reçu une réponse invalide du serveur amont.',
  ),
  s(
    503,
    'Service Unavailable',
    'Temporarily overloaded or in maintenance; may include Retry-After.',
    'Temporariamente sobrecarregado ou em manutenção; pode incluir Retry-After.',
    'Sobrecargado o en mantenimiento temporalmente; puede incluir Retry-After.',
    'Temporairement surchargé ou en maintenance ; peut inclure Retry-After.',
  ),
  s(
    504,
    'Gateway Timeout',
    'A gateway or proxy timed out waiting for the upstream server.',
    'Um gateway ou proxy expirou esperando o servidor de origem.',
    'Un gateway o proxy agotó el tiempo esperando al servidor de origen.',
    'Une passerelle ou un proxy a expiré en attendant le serveur amont.',
  ),
  s(
    505,
    'HTTP Version Not Supported',
    'The HTTP version of the request is not supported.',
    'A versão HTTP da requisição não é suportada.',
    'La versión HTTP de la petición no es compatible.',
    'La version HTTP de la requête n’est pas prise en charge.',
  ),
];

export function searchStatuses(query: string, locale: Locale): readonly HttpStatusEntry[] {
  const term = query.trim().toLowerCase();

  if (!term) {
    return httpStatuses;
  }

  return httpStatuses.filter(
    (entry) =>
      String(entry.code).startsWith(term) ||
      entry.name.toLowerCase().includes(term) ||
      entry.meaning[locale].toLowerCase().includes(term) ||
      (term.length === 3 && term.endsWith('xx') && String(entry.code).startsWith(term.charAt(0))),
  );
}

export const statusClass = (code: number): '1xx' | '2xx' | '3xx' | '4xx' | '5xx' =>
  `${String(Math.floor(code / 100))}xx` as '1xx';
