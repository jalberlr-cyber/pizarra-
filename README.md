# EduMuro - Muro Colaborativo de Evidencias Educativas

Plataforma colaborativa tipo Padlet diseñada para contextos escolares y universitarios, donde los estudiantes publican evidencias de actividades de aprendizaje en tarjetas interactivas multimedia (texto, imagen, video, audio, documentos PDF y enlaces), y los docentes pueden moderar, calificar con rúbricas y brindar retroalimentación cualitativa.

---

## 🏛️ 1. Arquitectura del Sistema

- **Frontend**: React 19 + TypeScript + Tailwind CSS (v4) + Lucide Icons + Motion
- **Backend**: Node.js + Express + TypeScript (`tsx` en desarrollo, `esbuild` en producción)
- **Modos de Diseño de Muro**:
  - **Columnas (Kanban)**: estructurado por fases didácticas (Planteamiento, Evidencias, Conclusiones).
  - **Cuadrícula (Blog / Masonry)**: flujo visual abierto para galerías y foros de debate.
  - **Lienzo Libre**: pizarra 2D con arrastre y posicionamiento libre de tarjetas (drag & drop con coordenadas `posX` y `posY`).
  - **Línea de Tiempo**: organización cronológica para hitos y secuencias temporales.
- **Roles de Usuario**:
  - **Docente**: Creación y gestión de tableros, asignación de códigos de acceso, evaluación formativa (rúbrica 0-100), retroalimentación pedagógica, fijación de tarjetas destacadas y exportación de reportes CSV.
  - **Estudiante**: Ingreso rápido mediante código alfanumérico o enlace, publicación multimedia, interacción con reacciones emoji y debate mediante comentarios.

---

## 🗄️ 2. Esquema de Base de Datos (Relacional / PostgreSQL / Supabase)

```sql
-- 1. Tabla de Usuarios (Docentes y Estudiantes)
CREATE TABLE users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(180) UNIQUE NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('docente', 'estudiante')),
    avatar VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Tabla de Tableros (Muros)
CREATE TABLE boards (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    subject VARCHAR(120) NOT NULL,
    description TEXT,
    cover_color VARCHAR(20) DEFAULT '#0369a1',
    cover_pattern VARCHAR(30) DEFAULT 'dots',
    cover_image VARCHAR(255),
    layout_type VARCHAR(20) NOT NULL DEFAULT 'columns' CHECK (layout_type IN ('columns', 'grid', 'free', 'timeline')),
    privacy VARCHAR(20) NOT NULL DEFAULT 'code' CHECK (privacy IN ('public', 'code', 'invite')),
    access_code VARCHAR(20) UNIQUE NOT NULL,
    creator_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Columnas o Fases del Tablero (para layout tipo 'columns')
CREATE TABLE board_columns (
    id VARCHAR(64) PRIMARY KEY,
    board_id VARCHAR(64) REFERENCES boards(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    sort_order INT NOT NULL DEFAULT 1
);

-- 4. Publicaciones (Tarjetas de Evidencia)
CREATE TABLE posts (
    id VARCHAR(64) PRIMARY KEY,
    board_id VARCHAR(64) REFERENCES boards(id) ON DELETE CASCADE,
    column_id VARCHAR(64) REFERENCES board_columns(id) ON DELETE SET NULL,
    author_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    content TEXT,
    evidence_type VARCHAR(20) NOT NULL CHECK (evidence_type IN ('text', 'image', 'video', 'link', 'document', 'audio')),
    media_url TEXT,
    media_title VARCHAR(200),
    file_name VARCHAR(200),
    file_size VARCHAR(50),
    mime_type VARCHAR(100),
    external_link TEXT,
    audio_url TEXT,
    tags TEXT[],
    due_date DATE,
    status VARCHAR(20) DEFAULT 'entregada' CHECK (status IN ('pendiente', 'entregada', 'revisada')),
    pos_x INT DEFAULT 50,
    pos_y INT DEFAULT 50,
    pinned BOOLEAN DEFAULT FALSE,
    color VARCHAR(20) DEFAULT '#ffffff',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Calificaciones y Retroalimentación Pedagógica
CREATE TABLE grades (
    id VARCHAR(64) PRIMARY KEY,
    post_id VARCHAR(64) UNIQUE REFERENCES posts(id) ON DELETE CASCADE,
    grader_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    score NUMERIC(5,2) NOT NULL,
    max_score NUMERIC(5,2) DEFAULT 100,
    feedback TEXT NOT NULL,
    graded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Comentarios Pedagógicos y Debate
CREATE TABLE comments (
    id VARCHAR(64) PRIMARY KEY,
    post_id VARCHAR(64) REFERENCES posts(id) ON DELETE CASCADE,
    author_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. Reacciones Emoji (Interacción)
CREATE TABLE reactions (
    post_id VARCHAR(64) REFERENCES posts(id) ON DELETE CASCADE,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    emoji VARCHAR(10) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (post_id, user_id, emoji)
);
```

---

## 🚀 3. Instalación y Ejecución Local

### Prerrequisitos
- Node.js 20+ y npm

### Pasos:
1. Clonar el repositorio:
   ```bash
   git clone <repo-url>
   cd react-example
   ```
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Iniciar el entorno de desarrollo (servidor Express + Vite integrado):
   ```bash
   npm run dev
   ```
   Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

4. Compilar para producción:
   ```bash
   npm run build
   npm start
   ```

---

## 🎯 4. Características Educativas Destacadas

- **Simulador de Roles en Vivo**: Puedes cambiar instantáneamente entre el docente (*Prof. Alejandro García*) y estudiantes (*Lucía*, *Mateo*, *Sofía*) desde el menú superior para verificar permisos de visualización y calificación.
- **Rúbrica Formativa de Evaluación**: Permite calificar con notas numéricas sobre 100, asignar sugerencias preestablecidas de rúbrica y redactar retroalimentación cualitativa.
- **Modo Presentación en Pantalla Completa**: Proyecta las evidencias en la pizarra interactiva del aula mediante diapositivas con navegación por teclado (`←`, `→`, `Espacio`).
- **Exportación Académica a CSV**: Descarga con un solo clic el registro de todos los estudiantes, fechas de entrega, tipo de evidencia, likes y notas para el libro de calificaciones escolar.
- **Acceso por Código**: Facilita la entrada de los estudiantes sin fricción mediante códigos amigables (ej: `SUSTAIN`, `BIO202`, `STEM-99`) o enlace directo `?room=CODE`.

---

## 🌟 5. Inspiración y Equivalencia con [alfredang/padlet](https://github.com/alfredang/padlet.git)

Esta solución adopta y eleva los conceptos centrales del repositorio de referencia:

| Característica en `alfredang/padlet` | Implementación en `EduMuro` |
| ------------------------------------ | --------------------------- |
| **Aula de Ciudades Sostenibles (T53_56)** | Tablero insignia preconfigurado con las 6 categorías temáticas (Urban Planning, Green Transport, Renewable Energy, Waste Management, Smart Cities, Water Sustainability). |
| **Room Code / Enlace de aula** | Códigos de acceso de 6-7 caracteres (`SUSTAIN`, etc.) y soporte de `?room=CODE` en la URL para ingreso automático. |
| **Sections (Columnas de aula)** | Soporte nativo de columnas dinámicas tipo Kanban donde el docente organiza etapas didácticas. |
| **Pin Posts (Fijar arriba)** | Algoritmo idéntico de partición en memoria: las tarjetas con `pinned: true` se sitúan siempre al inicio antes de aplicar el ordenamiento. |
| **Likes de 1 solo toque (❤️)** | Contador y selector de Me Gusta rápido con array de usuarios por evidencia. |
| **Banner de Avisos del Docente** | Cintillo superior de avisos editables en tiempo real por el profesor para fijar instrucciones de la clase. |
| **Filtros y Búsqueda (`filterAndSort`)** | Barra de etiquetas interactivas de categorías, filtros por estado (Pendiente, Entregada, Revisada) y orden por Más recientes, Más valorados, Mejor calificados y Alfabético. |
| **Exportación CSV (`admin.js`)** | Descarga instantánea de calificaciones y evidencias con campos detallados de rúbrica, likes y autoría. |
| **Modal Detallado + Comentarios** | Visor completo con soporte de múltiples imágenes, documentos PDF, reproductor de audio, enlaces interactivos y comentarios pedagógicos. |

