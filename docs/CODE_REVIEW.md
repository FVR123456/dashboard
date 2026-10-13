# Revision de codigo

Fecha: 2026-10-08. Dictamen: **requiere cambios**, especialmente antes de importar datos o desplegar las vistas SQL.

## Alcance y metodo

Se uso la skill solicitada de https://github.com/awesome-skills/code-review-skill.git, descargada a un directorio temporal fuera del proyecto. Cuatro agentes revisaron, sin modificar codigo, 133 archivos de primera parte: 25 de estado/librerias/SQL/tipos, 25 de paginas/componentes/entradas, 65 de graficos/estilos/tema y 18 de legacy/configuracion. Consultaron las referencias de React, TypeScript, seguridad, concurrencia, rendimiento y CSS pertinentes.

No se auditaron manualmente node_modules, dist, archivos comprimidos ni las skills de terceros. No se leyeron valores de entorno, contactaron servicios Supabase reales ni ejecutaron scripts de la skill descargada. Las reproducciones de los agentes usaron comprobaciones aisladas en memoria con hooks/persistencia simulados; no equivalen a pruebas end-to-end ni a un montaje real de React.

El revisor principal contrasto los hallazgos prioritarios con el codigo y ejecuto las comprobaciones de tipos y dependencias. Solo se anadio este informe; no se aplicaron correcciones.

## Prioridad 1: datos y seguridad

### 1. Reemplazo destructivo sin transaccion

[src/lib/storage.ts](src/lib/storage.ts#L214)

`replaceAll` elimina las tres tablas antes de insertar el reemplazo. Si falla un insert por formato, cuota o red, quedan datos vacios o parciales; tampoco comprueba los errores de los deletes. Reproduccion del agente con backend simulado y confirmacion directa del flujo. Validar el snapshot antes de cualquier borrado y efectuar el reemplazo en una RPC transaccional; publicar el nuevo estado solo despues del exito.

### 2. La importacion acepta estructuras invalidas

[src/pages/Settings.tsx](src/pages/Settings.tsx#L79)

`{"tasks":[{}],"projects":{},"resources":[]}` pasa la comprobacion porque solo se valida que tasks sea un array. Puede sustituir datos validos y romper el render o las escrituras. Reproduccion aislada del agente y confirmacion directa del importador. Validar cada entidad, enums, IDs unicos y referencias antes de llamar a importSnapshot. Complementa el problema transaccional anterior.

### 3. La carga borra recurrentes legitimas

[src/state/DataProvider.tsx](src/state/DataProvider.tsx#L116)

Dos tareas pendientes recurrentes con igual titulo/proyecto, pero distinta frecuencia o fecha, se consideran duplicadas y una se elimina tambien del backend. Reproduccion con tareas diarias/mensuales y confirmacion directa del filtro. No deduplicar por titulo: usar identidad explicita de serie/ocurrencia y no borrar automaticamente registros ambiguos.

### 4. Efectos secundarios dentro de actualizadores de estado

[src/state/DataProvider.tsx](src/state/DataProvider.tsx#L294), [src/main.tsx](src/main.tsx#L7)

Los callbacks de setSnapshot generan IDs y ejecutan persistencia, borrados y notificaciones. StrictMode puede repetirlos en desarrollo: completar una recurrente puede persistir dos sucesoras aunque el estado conserve una. El agente reprodujo el replay de callbacks; no monto un renderer real. Mantener los actualizadores puros y ejecutar comandos de persistencia con IDs creados una sola vez fuera del actualizador.

### 5. Vistas SQL sin aislamiento del invocador

[supabase/schema.sql](supabase/schema.sql#L87), [supabase/schema.sql](supabase/schema.sql#L97), [supabase/limits.sql](supabase/limits.sql#L117)

Las vistas publicas usan los permisos del propietario y no filtran por usuario; la vista administrativa incluye emails y actividad de auth.users. **Si anon/authenticated tienen SELECT**, pueden revelar datos entre usuarios pese al RLS de las tablas. Defecto confirmado en las definiciones; permisos reales y explotabilidad del despliegue no comprobados. Usar security_invoker donde corresponda y retirar acceso API a la vista administrativa. Verificar grants en Supabase antes de dar por confirmada una filtracion.

### 6. Edicion rapida guarda un titulo antiguo

[src/components/CardQuickEdit.tsx](src/components/CardQuickEdit.tsx#L35)

El borrador se inicializa una sola vez. Tras renombrar desde el dialogo completo, abrir el editor rapido aun montado y guardar puede restaurar el titulo anterior. Reproduccion aislada y confirmacion directa del useState. Inicializar el borrador al abrir o montar el editor solo mientras este abierto.

## Prioridad 2: comportamiento de la app actual

| Hallazgo | Evidencia y escenario | Correccion propuesta |
| --- | --- | --- |
| Escrituras concurrentes pueden retroceder datos | [DataProvider](src/state/DataProvider.tsx#L153) y [storage](src/lib/storage.ts#L205): upserts completos independientes; una peticion antigua puede finalizar despues de la nueva. Inspeccion, sin prueba de red. | Serializar por entidad/ID o controlar versiones en servidor y reconciliar errores. |
| Deshacer revierte trabajo posterior | [DataProvider](src/state/DataProvider.tsx#L278): borrar A, editar B, crear C y deshacer A restaura el array anterior completo. Reproduccion aislada y confirmacion directa. | Reinsertar exclusivamente los registros eliminados sobre el estado actual. |
| No se puede quitar la recurrencia | [DataProvider](src/state/DataProvider.tsx#L241): recurrence:null se convierte en una mezcla con la regla antigua. Reproduccion aislada y confirmacion directa. | Diferenciar campo omitido de null explicito y limpiar enlaces de recurrencia. |
| Completar por estado omite la siguiente ocurrencia | [DataProvider](src/state/DataProvider.tsx#L417) y [TaskDialog](src/components/TaskDialog.tsx#L154): drag/drop, cambio de estado y checkbox no ejecutan el mismo flujo. Reproduccion aislada. | Centralizar la transicion de completado para todas las acciones. |
| Crear/duplicar en Done produce estado contradictorio | [Board](src/pages/Board.tsx#L1446) y [DataProvider](src/state/DataProvider.tsx#L472): status done con completedAt null; subtareas copiadas pueden conservar estado completado. Reproduccion aislada. | Normalizar status/completedAt al crear y duplicar, incluidas subtareas. |
| Completar en lote reabre tareas | [Tasks](src/pages/Tasks.tsx#L299): con completadas visibles, la accion alterna todas las seleccionadas. Reproduccion aislada. | Usar una operacion idempotente de completar, no toggle. |
| Mover todo afecta otras swimlanes | [Board](src/pages/Board.tsx#L1809) y [DataProvider](src/state/DataProvider.tsx#L516): el selector usa solo status, no proyecto/filtro de la columna visible. Flujo trazado. | Pasar IDs explicitos del conjunto visible o indicar que la accion es global. |
| Drop entre columnas ignora la posicion de destino | [Board](src/pages/Board.tsx#L1412): se cambia estado y se retorna sin reordenar. Reproduccion aislada. | Actualizar la posicion destino junto con estado/swimlane. |
| Proyecto archivado aparece en dos lanes | [Board](src/pages/Board.tsx#L1288): tareas de proyectos archivados aparecen tambien en Sin proyecto, duplicando IDs draggable. Reproduccion aislada. | Hacer mutuamente excluyente la pertenencia a las lanes. |
| Acciones inmediatas descartan el borrador | [TaskDialog](src/components/TaskDialog.tsx#L96): editar texto y usar +15m o posponer cambia updatedAt y ejecuta setDraft(task). Flujo trazado. | No sustituir campos sucios al recibir actualizaciones de la misma tarea. |
| Metadatos obsoletos al cambiar tarjeta | [cardMeta](src/lib/cardMeta.ts#L102): el hook cambia listener pero no carga los metadatos de la nueva identidad. Inspeccion. | Recargar al cambiar usuario/cardId; considerar cambios entre pestanas. |
| Pomodoro sigue notificando a cero | [FocusTimerProvider](src/state/FocusTimerProvider.tsx#L134): cada tick vuelve a sonar/notificar y sigue acumulando tiempo. Confirmacion directa del intervalo. | Finalizar una sola vez y medir tiempo por timestamps. |
| Iniciar otro foco pierde tiempo acumulado | [FocusTimerProvider](src/state/FocusTimerProvider.tsx#L105): startFocus reinicia elapsed sin guardar/confirmar, incluso con una sesion pausada. Flujo trazado. | Reanudar la misma sesion o resolver la anterior antes de sustituirla. |
| Atajos de fila interceptan controles hijos | [TaskRow](src/components/TaskRow.tsx#L149): Space sobre seleccion puede completar; Enter en un boton activa la fila. Inspeccion. | Procesar atajos de fila solo cuando target === currentTarget. |
| Atajos consumen combinaciones con modificadores | [TaskCard](src/components/TaskCard.tsx#L104), [Calendar](src/pages/Calendar.tsx#L660): Ctrl+Backspace/Ctrl+T pueden ejecutar acciones de la app. Inspeccion. | Ignorar modificadores, composicion, repeticion y eventos ya atendidos. |
| Fallo de carga parece dashboard vacio | [AppShell](src/components/AppShell.tsx#L132): no presenta el error de carga del proveedor. Flujo trazado. | Estado persistente de error con reintento, separado de vacio/sincronizado. |
| Ajustes de notificacion no llegan al escaner | [NotificationSettings](src/components/NotificationSettings.tsx#L17): consumidores mantienen estados independientes hasta remontar. Reproduccion aislada. | Compartir el estado o emitir/suscribir cambios en la misma pestana. |
| CSV permite formulas de hoja de calculo | [csvExport](src/lib/csvExport.ts#L9), [metrics](src/lib/metrics.ts#L284): un titulo =1+1 se conserva como formula. CSV generado, sin abrir Excel. | Neutralizar prefijos de formulas en texto y compartir un serializador seguro. |
| Heatmap cuenta fuera del intervalo visible | [Heatmap](src/components/Heatmap.tsx#L37): una finalizacion antigua afecta total y escala aunque no aparezca en las 18 semanas. Reproduccion aislada. | Calcular total y maximo sobre las celdas visibles. |

## Graficos

Los siguientes afectan al uso actual de Metricas segun el agente. Los de posicion/touch/accesibilidad necesitan confirmacion visual o con dispositivo/lector de pantalla; no se hizo QA de navegador.

| Hallazgo | Evidencia | Correccion propuesta |
| --- | --- | --- |
| Tooltip conserva datos anteriores | [use-scheduled-tooltip](src/components/charts/use-scheduled-tooltip.ts#L57): cambiar valor/coordenada Y con igual indice/X mantiene la informacion anterior. Reproduccion aislada. | Incluir revision de datos/escalas o refrescar al cambiar estas. |
| Tooltip puede quedar cortado en movil | [tooltip-box](src/components/charts/tooltip/tooltip-box.tsx#L133): ancho 240, X 120, panel 140 y offset 16 dan left -36; el contenedor oculta overflow. Aritmetica confirmada. | Limitar ancho y hacer clamp despues de medir el panel. |
| Gestos sobre el grafico impiden scroll vertical | [area-chart](src/components/charts/area-chart.tsx#L232), [use-chart-interaction](src/components/charts/use-chart-interaction.ts#L341): touchAction none y preventDefault. Inspeccion. | Preservar pan vertical y cancelar solo el gesto necesario. |
| Sin acceso equivalente a valores por teclado/lector | [time-series-chart-shell](src/components/charts/time-series-chart-shell.tsx#L650), [use-chart-interaction](src/components/charts/use-chart-interaction.ts#L327): SVG aria-hidden e interaccion solo mouse/touch. Inspeccion. | Navegacion por teclado y resumen/tabla accesible. |
| Reduced motion no detiene animacion principal | [chart-reveal-clip](src/components/charts/chart-reveal-clip.tsx#L79), [line-loading-pulse](src/components/charts/line-loading-pulse.tsx#L101): animacion JS sin consultar preferencia. Inspeccion. | Consultar reduced motion y completar handoffs al saltar animaciones. |

Defectos adicionales de la biblioteca reutilizable, **no demostrados en la configuracion actual** (datos numericos, un grafico, hijos directos y sin loading/dashed-tail):

| Hallazgo | Evidencia | Correccion propuesta |
| --- | --- | --- |
| Decimacion pierde picos y duplica extremo | [decimate-time-series](src/components/charts/decimate-time-series.ts#L38): 10 puntos a 4 produce [0,5,9,9], omitiendo un pico en indice 2. Reproduccion aislada. | Corregir limites de buckets y probar extremos unicos/preservacion de picos. |
| Fases loading pueden quedar bloqueadas | [use-chart-phase-orchestrator](src/components/charts/use-chart-phase-orchestrator.ts#L78), [time-series-chart-shell](src/components/charts/time-series-chart-shell.tsx#L598): no existe animacion que entregue callback con vacio/un punto/pulso deshabilitado. Inspeccion. | Completar inmediatamente la fase cuando no puede renderizar la animacion. |
| Fragments omiten configuracion de series | [area-chart](src/components/charts/area-chart.tsx#L75): una Area directa registra una serie; dentro de fragment ninguna. Reproduccion React 18 aislada. | Aplanar fragments al extraer configuracion y clasificar capas. |
| ID de clip compartido entre instancias | [area-chart](src/components/charts/area-chart.tsx#L163): chart-area-grow-clip fijo. Inspeccion. | Generar ID por instancia con useId. |
| Frontera dashed usa longitud incorrecta | [series-dash-tail-overlay](src/components/charts/series-dash-tail-overlay.tsx#L57): puntos (0,0),(100,0),(200,1000) requieren longitud 100 en indice 1, no 552.49. Comprobacion geometrica. | Medir el limite sobre la geometria real. |
| Overlay queda obsoleto al cambiar geometria | [area](src/components/charts/area.tsx#L197): dependencias no incluyen escalas/curve. Inspeccion. | Actualizar la medida/cache con todos los inputs geometricos. |
| Dato ausente dibuja maximo y tooltip cero | [area](src/components/charts/area.tsx#L224), [chart-tooltip](src/components/charts/tooltip/chart-tooltip.tsx#L207): null/ausente usa Y pixel 0 y tooltip numerico 0. Inspeccion. | Definir gaps explicitos y no fabricar valores. |

## Configuracion y dependencias

1. **Gate lint ineficaz:** [package.json](package.json#L10) ejecuta tsc --noEmit sobre [tsconfig.json](tsconfig.json#L2), cuyo files esta vacio y solo referencia proyectos. El agente comprobo --listFilesOnly: salida vacia y exit 0. Usar comprobaciones explicitas de ambos proyectos o build mode; no es un linter de reglas.
2. **Patrones de entorno incompletos:** [.gitignore](.gitignore#L3) no cubre .env.production ni .env.production.local. Ignorar .env.* excepto ejemplos sanitizados. No se ha confirmado ningun secreto versionado.
3. **Headers ausentes del repositorio:** [netlify.toml](netlify.toml#L1) no define CSP/frame-ancestors, nosniff ni Referrer-Policy. Configurarlos y verificar los headers servidos. No se inspeccionaron headers reales; no afirmar clickjacking explotable sin esa comprobacion.
4. **Auditoria npm:** exit 1; **16 paquetes afectados: 11 high, 5 moderate, 0 critical**. Incluye cadenas Firebase/Firestore/grpc, Tailwind/chokidar/braces/micromatch, Vite/esbuild y react-router. Son conteos por paquete, no 16 vulnerabilidades independientes. Hay advisories de denegacion de servicio, lectura/path traversal del dev server y redirecciones; el advisory de hidratacion SSR no implica explotabilidad en esta SPA. Determinar uso/exposicion y actualizar con pruebas. npm sugiere varios cambios mayores y un downgrade de Firebase; no ejecutar audit fix --force indiscriminadamente.

## Legacy: HTML/Google Sheets

Estos hallazgos no afectan automaticamente al entrypoint React. La integracion Apps Script solo representa exposicion si alguien la despliega como se indica en el HTML.

| Prioridad | Hallazgo y escenario | Correccion propuesta |
| --- | --- | --- |
| P1 condicional | [HTML](dashboard_para_desarrolladores_google_sheets.html#L345), [Apps Script incluido](dashboard_para_desarrolladores_google_sheets.html#L561): despliegue Anyone con GET sin autenticar y POST [] que vacia filas. Inspeccion, sin endpoint contactado. | Autorizacion real, validacion antes de borrar y reemplazo serializado. |
| P2 | [CSV](js/app.js#L901), [setValues](dashboard_para_desarrolladores_google_sheets.html#L596): prioridad =1+1 atraviesa exportacion y strings de formulas llegan a Sheets. Bypass CSV reproducido. | Validar enums y tratar todos los textos como literales tambien en servidor. |
| P2 | [Exportador](js/app.js#L906): encodeURI conserva # como fragmento, truncando Task #1; algunas columnas no escapan comillas. Reproduccion aislada. | Blob y serializador CSV uniforme. |
| P2 | [Importador](js/app.js#L955): notas multilinea se cortan y ceros pasan a defaults (1 punto/2 horas). Reproduccion aislada. | Parser de registros completos y distinguir cero de ausente/invalido. |
| P2 | [Carga local](js/app.js#L191): [] valido restaura datos de muestra al recargar. Reproduccion aislada. | Mantener arrays vacios validos. |
| P2 | [IDs importados](js/app.js#L966), [borrado](js/app.js#L621): IDs duplicados hacen que borrar una tarea elimine varias. Flujo trazado. | Validar unicidad antes de aceptar los datos. |
| P2 | [Sincronizacion](js/app.js#L783): HTTP 200 con error JSON o pagina de login muestra Sync OK. Inspeccion. | Verificar esquema/respuesta y cantidad confirmada. |
| P3 | [Timer](js/app.js#L1061): recargar tras 59 segundos pierde progreso parcial; contar callbacks falla con throttling. Inspeccion. | Timestamps y persistencia en transiciones de ciclo de vida. |

## Comprobaciones realizadas

- `.\node_modules\.bin\tsc.cmd -p tsconfig.app.json --noEmit --incremental false`: completado sin diagnosticos.
- `.\node_modules\.bin\tsc.cmd -p tsconfig.node.json --noEmit --incremental false`: completado sin diagnosticos.
- `npm audit --json`: exit 1, conteos arriba. No se actualizaron dependencias.
- No se encontraron archivos de pruebas automatizadas del proyecto; los probes aislados de los agentes no se incorporaron a la suite.
- No se ejecuto el build de produccion para no sustituir dist, ni QA en navegador, pruebas PostgreSQL o validacion del despliegue real. Pasar tipos no prueba los flujos de negocio.

## Riesgos pendientes de verificacion

- [storage](src/lib/storage.ts#L191): carga sin paginacion; limite API menor que 5000 puede truncar tareas y exportaciones. Verificar el cap real y la politica de historial de 365 dias.
- [schema](supabase/schema.sql#L22): FK de proyecto no exige el mismo user_id; comprobar referencias cruzadas y constraints de aislamiento en PostgreSQL.
- [limits](supabase/limits.sql#L84): cuota count-then-insert sin serializacion puede excederse con transacciones concurrentes.
- [recurrence](src/lib/recurrence.ts#L23): completar tarde puede desplazar la hora de la siguiente ocurrencia. Confirmar semantica deseada.
- Drawer de no programadas en Calendar y overlay sortable de Board: verificar drag/foco y posibles IDs duplicados en navegador antes de elevarlos a bugs confirmados.

## Orden recomendado

1. Proteger importacion/reemplazo, quitar borrado heuristico y hacer puros los actualizadores.
2. Verificar/restringir grants de vistas SQL y priorizar dependencias segun exposicion real.
3. Unificar recurrencia/completado, reparar Deshacer/borradores y detener correctamente el timer.
4. Anadir pruebas de regresion para esos casos; despues corregir tablero, accesibilidad y biblioteca de graficos.