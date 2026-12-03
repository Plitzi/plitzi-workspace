# Conectores y elementos de presentación de contenido

Guía práctica para entender y usar los **conectores** de Plitzi: la vía declarativa para leer (y opcionalmente
escribir) en un CMS externo, más los elementos que convierten esos datos en páginas publicables.

Es la referencia de esta parte del sistema: el diseño se discutió en los RFC 0008 y 0009, que se borraron al
implementarse — el razonamiento sigue en el historial (`git log -- docs/rfc`) y las reglas viven aquí y en los
comentarios del código que las aplica.

---

## 1. Por qué existen los conectores

Plitzi es la **capa de presentación** de un CMS headless. No guarda, modela ni edita contenido: eso es trabajo del
CMS. Lo que sí hace es conectarse a él, traer sus registros y renderizarlos.

El problema que resuelven los conectores:

- Antes existía **Collections**, un backend propio de contenido. Se eliminó por completo (commit `de367118`) porque
  duplicaba el trabajo de un CMS.
- Quedaba un solo camino de datos: un elemento *provider* resuelto en el **servidor** por un **manifest declarativo**
  de conector.

La idea central:

> **Un conector es *data*, no código.** Todo lo que se necesita para hablar con un CMS (endpoint, auth, forma de la
> respuesta, filtros, paginación, escritura) está declarado en un documento JSON que interpreta un *engine* genérico.
> Conectar un CMS nuevo — o arreglar uno que cambió su API — es editar un documento, nunca desplegar código.

---

## 2. El manifest: qué es y para qué sirve

El `ConnectorManifest` (`apps/server/src/modules/connectors/types.ts`) es el contrato declarativo que describe cómo
hablar con un backend concreto. El *engine* (`engine.ts`) no sabe nada de Strapi ni de WordPress: lee el manifest,
resuelve plantillas y construye la petición.

Campos principales:

| Campo | Finalidad |
|-------|-----------|
| `id` | Identifier del conector (lo referencia el elemento `ApiContainer`). **No se autora**: lo estampa el adapter al leer la fila |
| `credential` | Identifier de la credencial a resolver. El secreto **nunca** forma parte del manifest |
| `baseUrl` | Origen de la API |
| `auth` | Esquema de autenticación: `in` (`header`\|`query`), `name`, `value` (plantilla, p. ej. `Bearer {{credential.token}}`) |
| `headers` | Cabeceras estáticas con valores plantilla |
| `endpoints.read` | Mapa de endpoints de lectura **con nombre**: `method` (verbo REST completo, default `GET`), `path`, `query`, `headers`, `body` + mapeo de respuesta (`itemsPath`, `totalPath`, `idPath`, `valuesPath`) y `pagination` opcional |
| `endpoints.write` | Mapa de endpoints de escritura **con nombre**: `method`, `path`, `query`, `headers`, `bodyPath`, `response`. **Ausente = read-only** |
| `pagination` | `offset` \| `page` \| `cursor` |
| `operators` | Plantillas de filtro por operador, p. ej. `eq: 'filters[{{field}}][$eq]={{value}}'` |
| `media` | `baseUrl` para rebasear URLs de media relativas (`/uploads/x.jpg` → absolutas) |
| `fields` | Nombres y tipos de campo; la **única** parte del manifest que ve el navegador (alimenta bindings tipados) |
| `projection` | `'full'` como escape: sirve el slice completo sin proyectar |

### Por qué es seguro

- El manifest es **estado del servidor**: nombra endpoints y esquemas de auth y nunca llega al navegador.
- Al cliente solo le baja el `identifier` del conector y sus `fields`.
- La credencial se referencia por identifier pero se resuelve en el servidor.
- Un conector es read-only hasta que su manifest declara `write`; una acción no declarada se **rechaza**, no se adivina.

### Por qué las llamadas van bajo `endpoints`, y por qué son mapas

`read` y `write` describen **peticiones**; `auth`, `headers`, `operators` y `media` describen la **conexión** y
aplican a todas. En plano las dos clases se leen como iguales y no hay sitio evidente donde añadir la siguiente
operación, así que las peticiones viven agrupadas bajo `endpoints`.

Y son **mapas abiertos**, no un `list` fijo más `create`/`update`/`delete`: un conector es un cliente REST
declarativo, y una API tiene tantas operaciones como tenga. Un CMS es solo el caso donde la lectura se llama `list`
y las escrituras se llaman como el CRUD. Un endpoint de escritura puede llamarse `escalate`, `publish` o
`sendInvoice`; el elemento o la interacción lo invocan **por nombre**, y lo que no está declarado el servidor lo
rechaza (405).

El verbo es el **vocabulario REST completo** (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`) en ambos
lados: lo que separa lectura de escritura es para qué sirve el endpoint, no qué verbo usa. Buscar se lee con `POST`,
un upsert se escribe con `PUT`. El body se manda salvo en los métodos que no lo llevan (`BODYLESS_METHODS`).

Lectura y escritura son mapas separados a propósito: solo los de escritura son alcanzables por `/_action`, así que
una lectura nunca puede invocarse como mutación ni una escritura montarse como fuente de datos.

El elemento elige su endpoint de lectura con el atributo `endpoint` (por defecto `list`).

No hay compatibilidad con la forma anterior (`list`/`write` en la raíz) a propósito: un manifest es un documento
escrito a mano de una feature pre-release, y un shim que lo sube en silencio es una segunda forma que el engine tiene
que seguir entendiendo para siempre. Un conector escrito con el layout viejo se vuelve a crear, una vez.

### Presets

El builder trae documentos de partida (`packages/sdk-shared/src/connectors/presets.ts`): **Strapi v5**, **WordPress
REST**, **Directus**, **Contentful CDA** y **Blank**. Son documentos, no adaptadores: rellenan el editor y cada campo
sigue siendo editable. Un preset obsoleto se corrige editando una fila, nunca con un release.

---

## 3. Arquitectura: las piezas

```
                       ┌─────────────────────────── B U I L D E R ───────────────────────────┐
                       │  Panel "Connectors"  ──  presets  ──  editor JSON del manifest     │
                       │  Credenciales (API, CMS or secret) ── SpaceCredentialForm          │
                       └───────────────┬─────────────────────────────────────────────────────┘
                                       │  GraphQL: SpaceConnectors + add/update/remove
                                       ▼
                       ┌──────────────────────────── S E R V E R ────────────────────────────┐
                       │  engine.ts ── fetchConnectorRecords / writeConnectorRecord           │
                       │  resolver.ts ── puente del elemento hacia el engine                  │
                       │  projection.ts ── recorta el slice a lo que la página bindea         │
                       │  resolveRscData.ts ── resuelve cada elemento runtime:"server"        │
                       │  rsc/handler.ts ── /_rsc (refresh, ?location=)                       │
                       │  actions/connectorWrite.ts ── POST /_action (escrituras)             │
                       └───────────────┬─────────────────────────────────────────────────────┘
                                       │  payload RSC (serverData) / respuestas
                                       ▼
                       ┌────────────────────────────── S D K ───────────────────────────────┐
                       │  ApiContainer (provider) ── publica el slice como fuente de bindings│
                       │    ├─ List (source: controlled) ── itera records                     │
                       │    ├─ Pagination ── UI sobre pageInfo                                │
                       │    └─ RichText ── cuerpo del CMS saneado                             │
                       └─────────────────────────────────────────────────────────────────────┘
```

### Servidor — `apps/server/src/modules/connectors/`

- **`engine.ts`**
  - `fetchConnectorRecords`: construye la URL resolviendo plantillas (Twig) con `credential`, `resource`,
    `routeParams`, `queryParams`, `limit/offset/page/cursor`; aplica filtros vía plantillas de operadores;
    normaliza la respuesta a `{ records, pageInfo }`; hace `rebaseMedia` de rutas relativas.
  - `writeConnectorRecord`: create/update/delete **solo si** el manifest declara la acción.
- **`resolver.ts`** — `createConnectorResolver`: lee los atributos del elemento (`connector`, `resource`,
  `singleRecord`, `filters`, `pagination`, `pageParam`…), resuelve manifest + credencial en el servidor y devuelve el
  slice que el elemento publicará. Un elemento sin conector resuelve a `undefined` (es un borrador, no un error).
- **`projection.ts`** — `collectBoundPaths` + `projectSlice`: reduce el slice a los caminos que la página realmente
  lee (privacidad y tamaño). `pageInfo`, `isEmpty`, `hasError` y `errorMessage` se conservan siempre.
- **`resolveRscData.ts`** — matchea la URL contra `schema.pages` (mismo matcher que el router cliente), extrae
  `routeParams` y resuelve en paralelo cada elemento `runtime: 'server'` del subtree, con timeout por elemento y
  aislamiento de fallos.
- **`rsc/handler.ts`** — `GET /_rsc`: reescribe la petición con `?location=` para resolver la página correcta en los
  refrescos cliente.
- **`actions/connectorWrite.ts`** — `POST /_action`: el navegador envía `{ elementId, action, recordId, values }`; el
  servidor valida que el elemento sea `runtime: 'server'`, tenga conector y que el conector declare la acción.

### Builder — `apps/builder/src/modules/Connectors/`

- **`Connectors.tsx`** — panel de gestión (listado + formulario + confirmación de borrado). Avisa cuando el space no
  tiene despliegue con SSR: un conector se resuelve en el servidor, y sin servidor no se resuelve en ningún sitio.
- **`ConnectorsContextProvider.tsx`** — carga `SpaceConnectors` vía SWR y sincroniza al store del builder (para que el
  inspector de elementos vea los conectores y sus operadores). Cada mutación revalida la query, así que el panel no
  puede quedarse mostrando otra cosa. También publica `hasServerRendering`, derivado de si algún `SpaceDeployment`
  usa credencial `ssr`.
- **`components/ConnectorForm/`** — nombre + preset + dos modos sobre el **mismo documento**:
  - **Basic** (`ConnectorBasicEditor`): arriba lo único que hay que rellenar sí o sí — **API URL** y **credencial**;
    el preset ya sabe el resto. Debajo, secciones plegables (Endpoints, Auth, Paging, Filters, Media) con
    **resumen en la cabecera cerrada** (`helpers/summarizeManifest.ts`), así que plegar no esconde información.
    **Endpoints** (`ConnectorEndpointsEditor` + `ConnectorEndpointEditor`) lista los de lectura y los de escritura,
    con añadir / renombrar / borrar; cada uno lleva nombre, verbo, ruta, query, headers, paginación propia (los de
    lectura) y pliega su propio mapeo de respuesta. Al añadir, el nombre sugerido sigue el vocabulario real
    (`list` → `detail` → `search`; `create` → `update` → `delete`) y el verbo va acorde; pasado eso, numera.
    Las secciones anidadas se distinguen por un raíl vertical que recorre cabecera y contenido, más sangría y
    tinte decreciente por profundidad — la sangría sola es ambigua con dos hermanas plegadas seguidas.
    **Ojo con el id de sección**: `useStorage` parte la clave por el primer punto y trata el resto como *path*
    lodash dentro de un único blob, así que un id que sea prefijo de otro (`read.list` vs `read.list.response`) se
    pisan — uno escribe un booleano donde el otro necesita un objeto, y el perdedor relee `undefined` y se cierra.
    Por eso el id se aplana a un solo segmento. La identidad de una fila de endpoint **es su nombre** (clavear por
    posición re-apunta cada fila posterior a una borrada hacia los datos de su vecina), y para que renombrar no
    re-monte en cada tecla el nombre se edita en estado local y se **confirma al salir del campo**; si está vacío o
    repetido, `onRename` devuelve false y el campo vuelve al valor guardado. Además van con `autoSync: false`: todas
    comparten la raíz `builder-state` y si no, un toggle notifica y re-renderiza a todas.
    El panel se sirve en el área central, así que va centrado con ancho máximo y los campos cortos fluyen en
    columnas (`FieldGrid`, `auto-fill`) en lugar de estirarse en un monitor ancho. La explicación de cada campo está
    en el `title` (hover) y, en prosa, tras el `?` de cada sección (`FieldHelp` + `ConnectorSectionContext`); el
    estado de plegado y de ayuda se recuerda por sección.
  - **Advanced** (`ConnectorAdvancedEditor`): el JSON tal cual se guarda, para el proveedor que no encaja.
  Cambiar de modo no convierte nada; se valida al guardar (`helpers/validateManifest.ts`).
- **`components/TokenInput/`** — campo de una línea con autocompletado de los tokens del engine
  (`getConnectorTokens`, en sdk-shared). Es la parte que un autor no puede adivinar: `{{offset}}` vs `{{page}}`
  decide si la paginación funciona.
- **Credencial**: se elige con `SpaceCredentialSelectorModal` filtrado a `custom`; el manifest solo guarda su
  identifier.
- GraphQL: `SpaceConnectorsQuery`, `SpaceAddConnectorMutation`, `SpaceUpdateConnectorMutation`,
  `SpaceRemoveConnectorMutation`.

### Builder — `apps/builder/src/modules/Credentials/`

Panel propio (icono llave) para crear, listar y borrar credenciales sin pasar por el modal de otra cosa. Un conector
necesita ese orden: el token del CMS tiene que existir **antes** de que haya un manifest que lo referencie.

### Elementos SDK

- **`ApiContainer`** — el *provider*. Ver sección 4.
- **`List`** (source `controlled`) — el repetidor: una plantilla por registro bajo scope `item`. No hay repeater
  nuevo; este ya es.
- **`Pagination`** — UI pura sobre cualquier `pageInfo`. Ver sección 5.
- **`RichText`** — cuerpo de CMS. Ver sección 5.

---

## 4. Cómo funciona el ApiContainer

Es el elemento que obtiene datos y los publica como fuente de bindings para sus descendientes. **Un elemento, dos
modos**, elegidos en Settings con **Data source** (`definition.runtime`):

| Data source | Dónde se resuelve | Uso típico |
|-------------|-------------------|------------|
| `Browser request` (`client`) | Fetch en el navegador | APIs públicas, JSON genérico, mocks |
| `Connector (server-side)` (`server`) | En el servidor vía conector + credencial | CMS autenticados, secretos, SSR |

### Ciclo de vida en runtime (`ApiContainer.tsx`)

1. **Identidad** — `useElement()` da `id` y `runtime`. El nombre de fuente es `apiContainer_<id>`;
   todo lo que bindean los hijos cuelga de ahí.
2. **Obtención del dato**
   - **Server**: `useRscData()` lee su propia porción del store, `rsc.data.<elementId>` (payload del SSR o de un
     refresh `/_rsc`). Se suscribe solo a su clave: un refresh parcial de otro provider no lo re-renderiza.
     El dato ya viene resuelto por el servidor (manifest + credencial + filtros + routeParams + paginación +
     proyección).
   - **Client**: `queryCompiled` resuelve la plantilla con `routeParams`/`queryParams` y `useApi` hace el fetch. La
     respuesta se publica como `data` (el body ya parseado) y `status` (el código HTTP).
3. **El slice publicado (el contrato)**

   ```jsonc
   {
     "records": [ { "id": "1", "values": { … } } ],   // modo list
     "record":  { "id": "1", "values": { … } },       // modo singleRecord
     "pageInfo": { "hasNextPage": true, "hasPrevPage": false, "from": 0, "to": 10,
                   "total": 42, "page": 1, "pageCount": 5, "nextCursor": "", "prevCursor": "" },
     "isLoading": false,
     "isEmpty": false,
     "hasError": false,
     "errorMessage": ""
   }
   ```

   Los campos de un registro van bajo `values`: una fila de un listado lee `list_<id>.item.values.title` y una página
   de detalle `apiContainer_<id>.record.values.title`.

   Se monta con un `StoreProvider` (`{ runtime: { sources: { apiContainer_<id>: slice } } }`) y
   `useRegisterSource` publica los `SourceField`s para el autocomplete de bindings. `isEmpty`/`hasError`/`isLoading`
   existen para autorar estados vacíos con bindings normales — sin slot mechanism.
4. **Paginación** — `useProviderPagination` maneja los modos `url`/`append`/`none` (ver sección 6).
5. **Interacciones** — callbacks `performQuery`, `loadMore`, `goToPage`; en modo server también `writeRecord`
   (parámetros `action` + `recordId`, hace `POST /_action`; al terminar invalida las peticiones de navegador
   cacheadas). Triggers `onApiSuccess` / `onApiError`. En modo cliente, con `cache: true` (desactivado por
   defecto), la respuesta vive en la caché de `@plitzi/sdk-shared/queries` durante `staleTime` segundos (30 por
   defecto); `performQuery` siempre vuelve a pedir — ver "Cached requests" en `docs/en/authoring-spaces.md`. El
   `performQuery` de un provider servido por el servidor recibe un `input` — `reloadApi(id, { q: '{{ state.search }}' })`
   en authoring — que se entrega a lo que lo resuelve junto a los route y query params de la página (una búsqueda, un
   filtro, cuántos mostrar), y se conserva para cada página que `loadMore` o `goToPage` pidan después y para cada
   refresco, hasta la siguiente consulta con un `input` — y por encima del `input` con el que se guardó el elemento. Un
   `input` enlazado vuelve a pedir cada vez que cambia (`useInputRefresh`). `cancelQuery` descarta la petición en vuelo
   (`cancelRsc` / `queryCache.cancel`), e `isLoading` es true mientras hay una.
6. **Render** — `<RootElement tag={subType}>` envuelve un `<StoreProvider>` con los children.

### Cómo sabe que debe esperar el RSC

1. **El flag compartido.** El autor pone `runtime: 'server'` en Settings. Ese mismo flag usa el servidor
   (`resolveRscData`) para decidir qué elementos resolver, y el elemento (`serverMode = runtime === 'server'`) para
   decidir qué leer. No hay "espera": `useRscData` está suscrito a `rsc.data.<id>` en el store y re-renderiza cuando
   ese slice cambia.
2. **La forma del payload distingue los casos** (`ApiContainer.tsx`):
   - `rsc.loaded === false` → RSC nunca cargó (builder, render client-only o `schema.rsc.enabled` false) → **mock**.
   - `loaded` pero el `id` no está → el payload **sí** llegó pero este elemento no resolvió
     (provider caído/mal configurado) → `emptyObject` + `hasError = true` (a propósito **no** mock: no se disfraza
     una caída de producción como contenido).
   - `id in serverData` → el slice del servidor.

### Seguridad

- En modo server el navegador nunca ve la URL del backend ni el secreto: el dato llega ya resuelto en el payload RSC.
- Una escritura viaja como `{ elementId, action, ... }`; el servidor resuelve el destino desde el schema publicado y
  rechaza lo que el conector no declara. El endpoint no es un proxy genérico.

---

## 5. Elementos relacionados

### Pagination (`structure`)

UI pura sobre cualquier `pageInfo`. **Nunca habla con el provider directamente** — por eso funciona también sobre
fuentes de plugins.

| Prop | Valores | Nota |
|------|---------|------|
| `pageInfo` | bind `{{apiContainer_x.pageInfo}}` | De ahí sale todo |
| `mode` | `pages` \| `loadMore` | Pager numerado o botón "cargar más" |
| `target` | `url` \| `interaction` | Navega solo, o solo emite `onPageChange` |
| `pageParam` | string | Debe coincidir con el del provider |
| `windowSize` | número | Páginas alrededor de la actual |

Emite el trigger `onPageChange`. En el builder (sin datos) renderiza los controles deshabilitados, para que el
elemento se pueda estilizar al seleccionarlo. Sus botones son slots — `previous`, `page`, `next`, `loadMore` — y la
página mostrada lleva `aria-current="page"`, que viste el estado `current` de la clase de `page`; el que no tiene
adónde ir está `disabled`.

### RichText (`basic`)

Renderiza el cuerpo de un CMS. **No** es `BlockHtml` (que ejecuta `<script>` a propósito, correcto para embeds
autoral y inaceptable para contenido de terceros).

- `content` — el body, bind desde el provider.
- `format` — `html` \| `markdown` \| `text` (Strapi devuelve HTML o markdown según el editor; Contentful y Ghost
  HTML; otros son texto).
- `mediaBaseUrl` — prefijo para `src`/`href` relativos dentro del cuerpo (el conector rebasea campos de registro,
  pero el markup dentro de un body le es opaco).

Sanea: quita `<script>`, manejadores de eventos y URLs `javascript:`, y rebasea media relativa. Después pone la clase
de cada slot en su parte — los slots de un `markdown`, con los mismos nombres (`heading`, `heading2`, `paragraph`,
`link`, `codeBlock`…), así un mismo tema viste el cuerpo en cualquier formato: el HTML se lee como texto, igual que
lo lee el saneador (`classHtmlParts`), así el servidor escribe las mismas clases que el navegador.

---

## 6. Paginación: URL vs append

Ambos modos comparten **un solo camino en el servidor**: el parámetro de página se lee del query string de la
petición.

| Modo | Comportamiento | Indexable | Uso |
|------|----------------|-----------|-----|
| `url` | El pager escribe `?<pageParam>=N` (por defecto `page`); el servidor resuelve esa ventana en SSR | Sí | Índices de blog, listados |
| `append` | El `ApiContainer` acumula en estado del navegador y pide solo el siguiente slice al servidor | No | "Load more" / infinito |

Detalles:

- Dos listas en una página usan `pageParam` distintos para paginar independientemente.
- `useProviderPagination` clavea la acumulación por la página que **reporta el servidor**, no por un contador local:
  un refresh completo vuelve a la página 1 y resetea la lista, que es lo que hace que navegar y volver se comporte.
- Un proveedor de tipo `cursor` no puede direccionar una ventana por ordinal: el cliente reenvía el token bajo el
  parámetro propio del elemento (`<pageParam>Cursor`) en lugar de reutilizar el número de página.

---

## 7. Página detalle `/posts/:id` y precargado SSR

El caso de uso que une todas las piezas: una URL como `/posts/123` que, **al cargar por primera vez, ya trae el post
resuelto** — sin spinner ni fetch inicial. El precargado ocurre en el servidor durante el SSR: el dato entra en el
HTML y el cliente solo hace *hydrate*.

### 7.1 Autoría

1. Crear una página con slug `posts/:id` (o en una carpeta `posts` con slug `:id`). El parámetro de ruta se llama
   `id`.
2. Dentro, un **ApiContainer** en modo server (**Data source = Connector (server-side)**) con:
   - `connector` — el conector del CMS.
   - `resource` — el tipo de contenido, p. ej. `posts`.
   - **Single record ON** — publica `record` en vez de `records`; el resolver fuerza `limit=1` y página 1.
   - Filtro: campo `id`, operador `eq`, valor `{{routeParams.id}}`. El Settings autocompleta el token porque lo
     extrae del slug.
   - Paginación: `none`.
3. Binds dentro de la página: título `{{apiContainer_<id>.record.values.title}}`, imagen
   `record.values.cover.url`, y el cuerpo en un **RichText** con `content` = `{{apiContainer_<id>.record.values.body}}`
   y el `format` que devuelva el CMS.

### 7.2 Qué ocurre al cargar (el preload)

1. Llega `GET /posts/123` al server SSR (`plitzi-sdk-server`).
2. `buildServerInfo` (`apps/server/src/helpers/buildServerInfo.ts`) llama a `config.adapters.space.rscData({ req, … })`
   — un solo `SSRRscContext`, con `loadOfflineData` para compartir la lectura del space que el render ya arrancó —,
   que invoca `resolveRscData`.
3. `resolveRscData` (`apps/server/src/modules/rsc/resolveRscData.ts`):
   - `getPaths` produce `/posts/:id` (el slug se parsea: `{{id}}` → `:id`).
   - `matchRoutePath` matchea `/posts/123` contra `/posts/:id` y extrae `routeParams = { id: '123' }`
     (`matchPath.ts` es un clon de react-router; el mismo matcher que usa el router cliente).
   - Recoge el subtree de la página y filtra los elementos `runtime === 'server'` → tu ApiContainer.
4. El resolver (`apps/server/src/modules/connectors/resolver.ts`):
   - Lee los atributos del elemento (connector, resource, singleRecord, filtros).
   - `space.connector` → manifest, `space.credential` → secreto, leído solo si es `custom`
     (**nunca** salen del server).
   - Llama a `fetchConnectorRecords` pasándole `routeParams`.
   - `resolveFilters` (`engine.ts`) renderiza el valor del filtro: `{{routeParams.id}}` → `'123'`; después la
     plantilla de operador produce `filters[id][$eq]=123`.
   - Fetch al CMS → normaliza → `singleRecord` publica `{ record, pageInfo, isEmpty, ... }` → `projectSlice` lo
     recorta a los caminos que bindeaste.
5. Ese slice entra en `serverData[elementId]` y se **incrusta en el HTML** dentro de `server.ssr.rscData`. Junto a él
   viaja `server.ssr.rscPath` (`buildServerInfo` → `resolveRscEndpoint`), que es cómo el cliente sabe que este origen
   tiene endpoint RSC.
6. Cliente: `Sdk.tsx` llama `useRscSync(server?.ssr)`, que proyecta ese bootstrap al store (`rsc.enabled`,
   `rsc.endpoint`, `rsc.data`, `rsc.loaded`) en el primer render. El ApiContainer server encuentra su `elementData` y
   pinta el post al instante — no hay fetch ni estado de carga inicial.

### 7.3 Navegación posterior

Si el visitante sigue un enlace a `/posts/456`, la navegación pide los datos del destino **antes** de ir:
`GET /_rsc?location=/posts/456` (`refreshRsc` con el destino; `navigation.pendingLocation` dice adónde va mientras
tanto). El handler reescribe la petición a esa página (`rsc/handler.ts`), se repite toda la resolución y el slice nuevo
se **fusiona** en `rsc.data`. `useRscSync` tiene como clave la **ubicación** — los route y query params de la navegación
y su `href`, no el `currentPageId`: `/posts/1` → `/posts/2` es la misma página con otro registro — y solo pide una
ubicación que el store no tiene (`rsc.location`), así que el cambio de ruta que sigue reutiliza lo que trajo el
prefetch: un render por clic, no dos.

La página que se deja se sigue dibujando un render o dos después de que la ruta cambió, y lo que pidan entonces sus
providers — un `input` bindeado que se resuelve otra vez contra la ruta nueva, una invalidación, un temporizador — se
preguntaría sobre la dirección NUEVA. Por eso un refresco parcial nombra solo los elementos que el servidor resuelve
allí (`collectServerElements`, el mismo recorrido que hace el servidor), y uno que no nombra ninguno no es una petición.

### 7.4 Casos borde

- **Post inexistente**: `singleRecord` sin registro → `isEmpty: true`, pero la respuesta es **HTTP 200** (el flag
  `notFoundStatus` aún no está implementado en el resolver). El autor puede bindear la visibilidad
  de un bloque "no encontrado" a `{{apiContainer_<id>.isEmpty}}`.
- **Filtro sin resolver**: si `{{routeParams.id}}` no resuelve, `resolveFilters` marca `unresolved` y se devuelve una
  ventana vacía — mejor que devolver la colección entera.
- **Render sin servidor** (embed client-only, builder, widget MCP): no hay `server.ssr.rscPath`, así que `rsc.enabled`
  queda en false — ni fetch a `/_rsc` (que sería un 404 contra el sitio anfitrión) ni congelado de los elementos
  `runtime: 'server'` contra un HTML de servidor que nunca existió. El proveedor server cae a su mock, igual que en
  el builder.
- **Seguridad**: ni la URL del CMS ni la credencial bajan al navegador; el cliente solo ve el slice proyectado.

---

## 8. Flujo de uso paso a paso

### 0. Prerrequisito

El espacio se sirve con SSR/RSC activado. El adapter del espacio del servidor da `connector` y `credential`
(`adapters.space`; `createConnectorResolver` los lee).

### 1. Crear la credencial (el secreto)

Panel lateral **Credentials** → *New credential* → **API, CMS or secret** (`SpaceCredentialForm`, sus tipos en
`@plitzi/sdk-shared/credentials`): nombre y los valores con nombre que usará el manifest, p. ej. `token`. Queda guardada con un `identifier`, cifrada en
reposo (`SpaceCredential.encryptedFields`). El secreto no baja al navegador ni entra nunca en el manifest.

### 2. Crear el conector

Panel lateral **Connectors** (aparece en `AppContainer.tsx` cuando el popup activo es `connectors`):

1. **New Connector**.
2. Elegir preset (**REST API**, **Strapi v5**, **WordPress REST**, **Directus**, **Contentful CDA**, **Blank**).
3. En **Basic**: **API URL** y credencial (botón de la llave). El resto ya viene del preset y está plegado:
   **Endpoints** (añadir/renombrar/borrar los de lectura y los de escritura, cada uno con método, ruta, query,
   headers y mapeo de respuesta), **Auth**, **Paging**, **Filters** y **Media**. Los campos de plantilla
   autocompletan tokens; la explicación de cada uno está en el hover y en prosa tras el `?` de la sección.
4. En **Advanced** está el mismo documento en JSON, para lo que el formulario no cubra.
5. Guardar (mutation `SpaceAddConnector`). Se valida antes: base URL, que haya al menos un endpoint de lectura y que
   cada endpoint tenga ruta, y que no se referencie `{{credential.…}}` sin credencial elegida — que si no autentica
   como nadie y la página lo ve como "la API nos rechazó".

### 3. Página índice (listado)

1. Arrastrar **ApiContainer**.
2. Settings (`ApiContainer/Settings.tsx`): **Data source = Connector (server-side)**, elegir connector, el
   **endpoint** de lectura (solo aparece si el conector declara más de uno; por defecto `list`), `resource`
   (`posts`), `limit`, **Pagination = URL (indexable)**.
3. Dentro, un **List** (source `controlled`) bindeado a `{{apiContainer_<id>.records}}`, con una card por registro:
   heading bindeado a `list_<listId>.item.values.title`, imagen a `item.values.cover.url`, etc.
4. Añadir **Pagination** bind `{{apiContainer_<id>.pageInfo}}`, mode `pages`, target `url`. Al clicar navega a
   `?page=N`; el servidor resuelve esa ventana (SSR, indexable, botón atrás correcto).

### 4. Página detalle

Paso a paso completo con precarga SSR en la **sección 7** (página `/posts/:id`). Resumen: página con slug
parametrizado, **ApiContainer** con **Single record ON** + filtro `slug eq {{routeParams.slug}}` (el filtro es
plantilla; se resuelve en el servidor — es todo el mecanismo del detalle), **RichText** bind al body, y visibilidad
"no encontrado" bindeada a `isEmpty`.

### 5. Escrituras (opcional)

Si el manifest declara endpoints de escritura, el `ApiContainer` server expone **un** callback `writeRecord` con
parámetros `action` (el nombre del endpoint: `create`, `escalate`, `sendInvoice`…) y `recordId`. Es uno y no tres
porque los nombres los pone quien escribe el manifest; tres verbos fijos solo servirían para conectores que
casualmente los usaran. Conéctalo desde un botón o formulario vía interacciones: el navegador hace `POST /_action`
con el id del elemento y el nombre de la acción — nunca una URL, un conector ni una credencial — y el servidor
valida toda la cadena y rechaza (405) lo que el manifest no declare.

### 6. Publicar

`resolveRscData` matchea la URL → `routeParams` → resuelve cada elemento `runtime: 'server'` (timeout por elemento)
→ slice proyectado solo a lo bindeado → HTML + store. El cliente solo refresca con `/_rsc?location=…&page=N`.

Publicar además **copia cada manifest** a una fila etiquetada `(environment, revision)`, igual que hace con el
schema, el style y las acciones. La fila viva —`main`, revisión 0— sigue siendo el borrador que edita el builder.

### 6.1 Los manifests se versionan con el deploy

Qué versión se lee lo decide quién arranca la lectura:

| Lo arranca | Lee |
| --- | --- |
| Una página — un elemento `runtime: 'server'`, un `/_rsc`, un `/_action` | el manifest con el que esa página se publicó |
| Un webhook, un cron, un trigger propio del deployment | el borrador |

La segunda fila es deliberada: nada en un emisor externo ni en un reloj nombra una revisión, y fijar una dejaría un
flow congelado hablando con una integración que su autor ya corrigió. Una acción y los manifests que atraviesan sus
pasos salen de la **misma** revisión: mezclar versiones dentro de un run es la misma discrepancia en miniatura.

Una revisión sin copia —un space publicado antes de que esto existiera— cae al borrador, que es lo que hacía antes.
Se extingue sola: en cuanto ese space vuelve a publicar, pasa a tener su propia versión.

**Consecuencia operativa:** arreglar un manifest porque el CMS cambió su API arregla el borrador. Las páginas ya
publicadas siguen leyendo por el manifest con el que salieron **hasta que vuelves a publicar**.

### Variante "load more"

En el `ApiContainer`, **Pagination = Load more**; añade un `Pagination` en modo `loadMore` con target
`interaction`, y conecta su trigger `onPageChange` al callback `loadMore` del provider (acumula en cliente, no
indexable).

---

## 9. Referencia rápida de rutas de código

| Pieza | Ruta |
|-------|------|
| Tipos del manifest | `apps/server/src/modules/connectors/types.ts` |
| Engine (lectura/escritura) | `apps/server/src/modules/connectors/engine.ts` |
| Resolver (puente RSC) | `apps/server/src/modules/connectors/resolver.ts` |
| Proyección del slice | `apps/server/src/modules/connectors/projection.ts` |
| Resolución RSC | `apps/server/src/modules/rsc/resolveRscData.ts` |
| Inyección de `server.ssr` (rscData + rscPath) | `apps/server/src/helpers/buildServerInfo.ts` |
| Publicación del endpoint RSC | `apps/server/src/core/services/resolve.ts` (`resolveRscEndpoint`) |
| Matcher de rutas (cliente/servidor) | `packages/sdk-shared/src/navigation/matchPath.ts` + `routes.ts` |
| Endpoint `/_rsc` | `apps/server/src/modules/rsc/handler.ts` |
| Endpoint `/_action` | `apps/server/src/modules/actions/connectorWrite.ts` |
| Panel del builder | `apps/builder/src/modules/Connectors/` |
| Presets | `packages/sdk-shared/src/connectors/presets.ts` |
| Credencial CMS | `apps/builder/src/modules/Space/Models/SpaceCredentialForm.tsx` |
| Elemento provider | `packages/sdk-elements/src/elements/provider/ApiContainer/ApiContainer.tsx` |
| Settings del provider | `packages/sdk-elements/src/elements/provider/ApiContainer/Settings.tsx` |
| Paginación del provider | `packages/sdk-elements/src/elements/provider/ApiContainer/hooks/useProviderPagination.ts` |
| Escritura del provider | `packages/sdk-elements/src/elements/provider/ApiContainer/hooks/useProviderWrite.ts` |
| Elemento Pagination | `packages/sdk-elements/src/elements/structure/Pagination/Pagination.tsx` |
| Elemento RichText | `packages/sdk-elements/src/elements/basic/RichText/RichText.tsx` |
| Bootstrap RSC → store (cliente) | `packages/sdk-shared/src/server/rsc/useRscSync.ts` |
| Refresh RSC (cliente) | `packages/sdk-shared/src/server/rsc/refreshRsc.ts` + `useRscRefresh.ts` |
| Fuente de interacciones | `packages/sdk-interactions/src/InteractionsSourcesProvider.tsx` |

---

## 10. Conceptos clave en una frase

- **Manifest** → el único documento que hay que tocar para conectar un CMS o arreglar uno que cambió su API; el
  arreglo llega a las páginas publicadas al publicar de nuevo, no antes.
- **Slice** → el objeto que publica el provider; es el contrato que bindean List, Pagination y RichText.
- **`runtime: 'server'`** → el flag compartido entre el servidor (qué resolver) y el elemento (qué esperar).
- **Proyección** → el servidor solo envía lo que la página bindea.
- **`/_action`** → el navegador nombra un *elemento*, nunca una URL ni una credencial; el servidor decide.
- **`/_rsc`** → el refresco cliente viaja con `?location=` para que el servidor sepa en qué página está el visitante.
- **`server.ssr.rscPath`** → lo publica el servidor que renderizó la página; sin él no hay RSC en ese render, por muy
  `enabled` que esté el schema.
- **`rsc` en el store** → la verdad viva del payload (`rsc.data.<elementId>`); `server.ssr` es solo el arranque.
