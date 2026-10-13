# ⚡ Dashboard IDOM | Centro de Mando Táctico y Operativo

> Plataforma unificada de gestión ágil de tareas, temporizador de trabajo profundo y centro de recursos de ingeniería de datos para el ecosistema Microsoft Fabric, Power BI y SAP.

[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database%20%26%20Auth-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Netlify](https://img.shields.io/badge/Deploy-Netlify-00C7B7?logo=netlify&logoColor=white)](https://www.netlify.com/)

---

## 📌 Descripción General

El **Dashboard IDOM** proporciona un centro de mando de alto rendimiento diseñado para consultores técnicos, ingenieros de datos y directores de proyectos. Conecta la planificación táctica diaria con la ejecución en foco profundo y el acceso instantáneo a artefactos corporativos.

### Capacidades Principales
- 🎯 **Vista "Hoy":** Arranque de jornada con selector de prioridades, tareas clave del día y estado rápido.
- 📋 **Tablero Kanban:** Gestión visual interactiva con `@dnd-kit`, balance de cargas de trabajo y flujos de estado.
- ⏱️ **Focus Timer Global:** Temporizador de enfoque (Pomodoro) integrado en la barra de navegación persistente.
- 📊 **Métricas y Analíticas:** Visualización de tiempos de ciclo y cumplimiento mediante gráficos vectoriales (`@visx` y `@mui/x-charts`).
- 🔗 **Catálogo de Recursos:** Enlaces directos a lakehouses, notebooks, pipelines de Microsoft Fabric, informes Power BI y SAP.
- ⚡ **Offline-First con Supabase:** Almacenamiento local resiliente (`localStorage`) con sincronización en la nube mediante PostgreSQL y Row Level Security (RLS).
- ⌨️ **Productividad por Teclado:** Command Palette global (`Ctrl+K`), captura rápida con lenguaje natural (`chrono-node`) y búsqueda difusa (`fuse.js`).

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Framework & Core** | React 18, TypeScript 5.9, Vite 5.4 |
| **Estilos & UI** | Tailwind CSS 3.4, Material UI v9, Emotion, Lucide Icons, Framer Motion |
| **Visualización** | @visx (Shape, Responsive, Scale, Grid, Curve), @mui/x-charts, D3-shape, D3-array |
| **Persistencia** | Supabase JS Client, PostgreSQL (esquemas y RLS), LocalStorage fallback |
| **Utilidades** | date-fns, chrono-node, fuse.js, nanoid, canvas-confetti |
| **Despliegue** | Netlify (SPA redirects y cabeceras CSP configuradas en `netlify.toml`) |

---

## 🚀 Inicio Rápido

### Requisitos Previos
- [Node.js](https://nodejs.org/) v18.0.0 o superior
- Gestor de paquetes `npm` (o `pnpm` / `yarn`)

### 1. Clonar el repositorio e instalar dependencias
```bash
git clone https://github.com/<usuario-o-organizacion>/dashboard.git
cd dashboard
npm install
```

### 2. Configurar variables de entorno
Copia la plantilla de ejemplo y ajusta tus credenciales de Supabase si deseas sincronización en la nube:
```bash
cp .env.example .env
```
Contenido de `.env`:
```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-clave-anon-publica
```
*(Si no se configuran, la aplicación opera en modo local con `localStorage`).*

### 3. Configuración de Base de Datos (Opcional - Supabase)
Si utilizas un proyecto de Supabase, ejecuta los scripts SQL ubicados en `supabase/` en el SQL Editor de tu panel de Supabase:
1. `supabase/schema.sql` (tablas, RLS, índices, vistas de rendimiento y procedimiento de snapshot).
2. `supabase/limits.sql` (restricciones de cuota, triggers defensivos y límites de usuario).

### 4. Ejecutar en desarrollo
```bash
npm run dev
```
La aplicación estará disponible en `http://localhost:5173`.

### 5. Compilación para producción
```bash
npm run build
```
Genera la compilación optimizada en `dist/` previa verificación de tipos con TypeScript.

---

## 📁 Estructura del Proyecto

```
dashboard/
├── docs/                 # Documentación técnica, diseño y especificaciones
│   ├── CODE_REVIEW.md    # Auditoría técnica de código y seguridad
│   ├── DESIGN.md         # Tokens de diseño, colores y tipografía
│   └── PRODUCT.md        # Especificación y arquetipos de producto
├── public/               # Favicon y directivas estáticas (_redirects)
├── src/
│   ├── assets/           # Recursos gráficos estáticos
│   ├── components/       # Componentes React modulares (Kanban, FocusTimer, UI, Charts)
│   ├── context/          # Proveedores de estado React (Auth, Data, FocusTimer, UI, Theme)
│   ├── domain/           # Lógica y modelos de dominio (aging, métricas, metadatos)
│   ├── hooks/            # Custom React hooks (acceso a contextos y listeners)
│   ├── lib/              # Utilidades de bajo nivel y helpers de clases (Tailwind)
│   ├── pages/            # Vistas principales de la aplicación (Today, Board, Tasks, Metrics, Resources)
│   ├── services/         # Clientes de persistencia (Supabase y Storage adapter)
│   ├── theme/            # Tokens de diseño y temas visuales de MUI
│   └── types/            # Definiciones de tipos e interfaces TypeScript
├── supabase/             # Scripts SQL de esquema, cuotas y políticas RLS
├── netlify.toml          # Configuración de build, redirects y CSP
├── package.json          # Dependencias y scripts del proyecto
├── tailwind.config.js    # Configuración de Tailwind CSS
└── vite.config.ts        # Configuración del empaquetador Vite
```

---

## 📚 Documentación Adicional

- [Especificación del Producto](docs/PRODUCT.md)
- [Guía del Sistema de Diseño](docs/DESIGN.md)
- [Auditoría y Revisión de Código](docs/CODE_REVIEW.md)
