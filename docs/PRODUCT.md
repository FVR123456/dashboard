# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Consultores técnicos e ingenieros de datos:** Desarrolladores y analistas que gestionan pipelines, lakehouses, notebooks, modelos semánticos en Microsoft Fabric y reportes en Power BI.
- **Directores de proyectos:** Líderes que supervisan entregables clave, estado de tareas en backlog y tableros kanban, tiempos de ciclo y cumplimiento de fechas.
- **Especialistas y consultores SAP:** Profesionales del ecosistema SAP que coordinan integraciones, flujos de trabajo e hitos operativos.

## Product Purpose

Proporcionar un centro de mando unificado y de alto rendimiento que conecta la ejecución táctica (tablero kanban, gestión de tareas y prioridades) con el trabajo profundo (temporizador de enfoque Pomodoro/focus timer, vista diaria de hoy) y el acceso inmediato a activos técnicos de trabajo (Fabric, Power BI, SAP, enlaces de proyectos). El éxito significa cero fricción entre planificar, enfocarse y ejecutar el trabajo técnico diario.

## Positioning

A diferencia de gestores de tareas genéricos desconectados de los entornos de trabajo técnicos, este dashboard combina gestión ágil de tareas con atajos directos a artefactos de ingeniería de datos y sistemas corporativos (Fabric, Power BI, SAP), soporte de sincronización híbrida (modo local offline-first con persistencia en Supabase en la nube) y un temporizador de enfoque integrado en la barra de herramientas.

## Operating Context

- Entorno de consultoría tecnológica y gestión de proyectos de datos (IDOM / clientes corporativos).
- Uso diario continuo en escritorio web: vista "Hoy" para arrancar la jornada y ejecutar tareas en foco, vista "Tablero" para balancear carga de trabajo, "Tareas" para listas filtradas, y "Métricas" para análisis de ciclo de entrega.
- Flujos con atajos de teclado globales (`Cmd/Ctrl+K` para Command Palette, `N` para nueva tarea, `?` para atajos).

## Capabilities and Constraints

- **Capacidades confirmadas:**
  - Vistas dedicadas: Hoy (`/`), Tablero Kanban (`/tablero`), Lista de tareas (`/tareas`), Calendario (`/calendario`), Métricas y analíticas (`/metricas`), Catálogo de enlaces/recursos (`/enlaces`), Etiquetas (`/etiquetas`), Ajustes (`/ajustes`).
  - Temporizador de enfoque (Focus Timer) global integrado con barra de control.
  - Sincronización dual: modo local (`localStorage` offline-first) y sincronización con Supabase (Auth + PostgreSQL).
  - Captura rápida con lenguaje natural (`chrono-node`) y búsqueda difusa (`fuse.js`).
  - Tematización dual (Modo claro / Modo oscuro con tokens semánticos IDOM).
- **Restricciones técnicas:**
  - Stack: React 18, TypeScript, Vite, Material UI (MUI v9) + Tailwind CSS, Motion.
  - Respetar la integridad de datos transaccionales y aislamiento por usuario.

## Brand Commitments

- **Identidad Corporativa:** Paleta basada en la identidad oficial de IDOM: Azul Real (#10069F) y Cian (#3EB7DE), complementada con paletas semánticas y de SAP (#0070F2).
- **Tipografía:** *Plus Jakarta Sans* para interfaz y lectura; *Fira Code* para números tabulares, códigos y métricas.
- **Tono y Voz:** Profesional, sobrio, preciso, enfocado en la productividad sin distracciones innecesarias.

## Evidence on Hand

- Código fuente completo en [`src/`](src/) con vistas, servicios de almacenamiento y tokens de diseño.
- Esquemas de base de datos en [`supabase/`](supabase/).
- Tokens de diseño unificados en [`src/theme/design-tokens.ts`](src/theme/design-tokens.ts).

## Product Principles

1. **Claridad sobre adorno:** La interfaz debe ser una herramienta de trabajo precisa; nada debe competir con las prioridades reales del usuario.
2. **Cero fricción de captura y foco:** Iniciar una sesión de enfoque o registrar una tarea debe tomar segundos, mediante teclado o interfaz de un solo toque.
3. **Resiliencia de datos:** Funcionamiento confiable en local sin bloquearse por latencia o desconexión del backend.
4. **Respeto al ritmo diario:** La vista "Hoy" debe calmar la carga cognitiva, mostrando únicamente lo que requiere atención inmediata.

## Accessibility & Inclusion

- Contraste WCAG AA/AAA para texto y estados interactivos en ambos modos de color.
- Navegación completa por teclado con atajos globales y accesibilidad semántica en modales y menús.
