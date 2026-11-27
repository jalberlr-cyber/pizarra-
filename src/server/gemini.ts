import { GoogleGenAI } from '@google/genai';
import type { EvaluationRubric, GenerateRubricRequest } from '../types/index.ts';

// Initialize Gemini client on server with mandatory 'aistudio-build' User-Agent
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

export async function generateEvaluationRubric(
  req: GenerateRubricRequest,
  instructorName: string = 'Instructor SENA'
): Promise<EvaluationRubric> {
  const prompt = `
Actúa como un Experto Pedagógico del SENA (Servicio Nacional de Aprendizaje de Colombia), especialista en Formación Profesional Integral (FPI), diseño curricular y evaluación por competencias laborales.

Genera una RÚBRICA DE EVALUACIÓN PEDAGÓGICA profesional para el siguiente Muro de Aprendizaje:

- Título del Muro / Actividad: "${req.boardTitle}"
- Programa / Área / Asignatura: "${req.boardSubject || 'Formación Profesional Integral'}"
- Descripción de la Actividad: "${req.boardDescription || 'Evidencias de formación técnica'}"
- Competencia SENA: "${req.competencies || 'Competencia técnica según diseño curricular'}"
- Resultados de Aprendizaje (RAP): "${req.learningObjectives || 'Alcanzar los criterios de desempeño y conocimientos esenciales'}"
- Tipos de evidencia a evaluar: ${(req.evidenceTypes || ['Conocimiento', 'Desempeño', 'Producto']).join(', ')}
- Ficha de Formación: "${req.targetFicha || 'Ficha en desarrollo'}"
${req.customInstructions ? `- Instrucciones pedagógicas adicionales del instructor: "${req.customInstructions}"` : ''}

La rúbrica debe responder fielmente a los estándares del SENA (Criterios de Evaluación, Indicadores de Logro, y tres tipos de evidencias: Conocimiento, Desempeño y Producto).
Cada criterio debe tener 4 niveles de desempeño:
1. Excelente (Aprobado Sobresaliente - Dominio total del criterio, autonomía y calidad técnica superior)
2. Bueno (Aprobado Satisfactorio - Cumple adecuadamente con los requerimientos técnicos y metodológicos)
3. Aceptable (En Proceso / Básico - Cumple parcialmente, requiere ajustes mínimos)
4. Deficiente (Por Mejorar / No Aprobado - No evidencia el logro del aprendizaje o presenta fallas críticas)

Devuelve ÚNICAMENTE un objeto JSON válido con la siguiente estructura exacta:
{
  "title": "Rúbrica de Evaluación: [Nombre representativo]",
  "competency": "[Código y nombre de la competencia SENA]",
  "learningOutcome": "[Resultado de Aprendizaje - RAP]",
  "summary": "[Resumen pedagógico del propósito de esta evaluación en 2 o 3 oraciones]",
  "scaleType": "puntos_100",
  "totalWeight": 100,
  "criteria": [
    {
      "id": "crit-1",
      "name": "[Nombre del Criterio de Evaluación SENA]",
      "description": "[Qué se evalúa exactamente]",
      "weightPercentage": 25,
      "evidenceType": "Producto",
      "levels": {
        "excelente": {
          "label": "Excelente (Sobresaliente)",
          "scoreRange": "90 - 100 pts (4.6 - 5.0)",
          "description": "[Descripción clara y medible del desempeño excelente]"
        },
        "bueno": {
          "label": "Bueno (Satisfactorio)",
          "scoreRange": "75 - 89 pts (3.8 - 4.5)",
          "description": "[Descripción del desempeño bueno]"
        },
        "aceptable": {
          "label": "Aceptable (En Proceso)",
          "scoreRange": "60 - 74 pts (3.0 - 3.7)",
          "description": "[Descripción del desempeño aceptable]"
        },
        "deficiente": {
          "label": "Deficiente (No Aprobado)",
          "scoreRange": "0 - 59 pts (1.0 - 2.9)",
          "description": "[Descripción de las deficiencias o faltantes]"
        }
      }
    }
  ],
  "pedagogicalRecommendations": [
    "[Recomendación 1 para el instructor y aprendices]",
    "[Recomendación 2 sobre retroalimentación oportuna]",
    "[Recomendación 3 sobre planes de mejoramiento]"
  ],
  "senaGuidelines": "Alineado con el Estatuto de la Formación Profesional Integral del SENA (Acuerdo 008 de 1997) y Guía de Evaluación del Aprendizaje."
}
La suma de "weightPercentage" de todos los criterios debe ser exactamente 100. Genera entre 3 y 5 criterios representativos.
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        systemInstruction: 'Eres un diseñador curricular y pedagogo experto del Servicio Nacional de Aprendizaje SENA de Colombia. Respondes exclusivamente con JSON estructurado en español.',
        responseMimeType: 'application/json'
      }
    });

    const responseText = response.text;
    if (!responseText) {
      throw new Error('Gemini no generó contenido de respuesta.');
    }

    const parsed = JSON.parse(responseText);

    const rubric: EvaluationRubric = {
      id: `rubric-${Date.now()}`,
      boardId: req.boardId,
      title: parsed.title || `Rúbrica de Evaluación: ${req.boardTitle}`,
      competency: parsed.competency || req.competencies || 'Competencia Técnica SENA',
      learningOutcome: parsed.learningOutcome || req.learningObjectives || 'Resultado de Aprendizaje Integral',
      summary: parsed.summary || 'Instrumento de evaluación integral de evidencias.',
      scaleType: parsed.scaleType || 'puntos_100',
      totalWeight: parsed.totalWeight || 100,
      criteria: (parsed.criteria || []).map((c: any, idx: number) => ({
        id: c.id || `crit-${idx + 1}`,
        name: c.name || `Criterio ${idx + 1}`,
        description: c.description || '',
        weightPercentage: Number(c.weightPercentage) || 25,
        evidenceType: c.evidenceType || (idx === 0 ? 'Conocimiento' : idx === 1 ? 'Desempeño' : 'Producto'),
        levels: {
          excelente: {
            label: c.levels?.excelente?.label || 'Excelente (Sobresaliente)',
            scoreRange: c.levels?.excelente?.scoreRange || '90 - 100 pts',
            description: c.levels?.excelente?.description || 'Demuestra dominio superior.'
          },
          bueno: {
            label: c.levels?.bueno?.label || 'Bueno (Satisfactorio)',
            scoreRange: c.levels?.bueno?.scoreRange || '75 - 89 pts',
            description: c.levels?.bueno?.description || 'Cumple con los requerimientos esenciales.'
          },
          aceptable: {
            label: c.levels?.aceptable?.label || 'Aceptable (En Proceso)',
            scoreRange: c.levels?.aceptable?.scoreRange || '60 - 74 pts',
            description: c.levels?.aceptable?.description || 'Cumplimiento básico con oportunidades de mejora.'
          },
          deficiente: {
            label: c.levels?.deficiente?.label || 'Deficiente (No Aprobado)',
            scoreRange: c.levels?.deficiente?.scoreRange || '0 - 59 pts',
            description: c.levels?.deficiente?.description || 'No cumple con las evidencias requeridas.'
          }
        }
      })),
      pedagogicalRecommendations: parsed.pedagogicalRecommendations || [
        'Proporcionar retroalimentación cualitativa en el muro dentro de las 48 horas posteriores a la entrega.',
        'Brindar concertación de plan de mejoramiento a los aprendices que alcancen nivel Deficiente.',
        'Fomentar la coevaluación entre pares en la fase de análisis y sustentación.'
      ],
      senaGuidelines: parsed.senaGuidelines || 'Alineado con el Estatuto de la Formación Profesional Integral del SENA.',
      createdAt: new Date().toISOString(),
      createdByInstructorName: instructorName
    };

    return rubric;
  } catch (err: any) {
    console.warn('Gemini rubric generation fallback engaged:', err?.message || err);
    // Institutional fallback if Gemini API is temporarily busy or network delayed
    return createInstitutionalFallbackRubric(req, instructorName);
  }
}

function createInstitutionalFallbackRubric(
  req: GenerateRubricRequest,
  instructorName: string
): EvaluationRubric {
  return {
    id: `rubric-${Date.now()}`,
    boardId: req.boardId,
    title: `Rúbrica de Evaluación: ${req.boardTitle}`,
    competency: req.competencies || '220501096 - Desarrollar la solución de software según requerimientos y arquitectura técnica',
    learningOutcome: req.learningObjectives || 'Apropiar los fundamentos conceptuales y metodológicos según los lineamientos de la FPI.',
    summary: `Instrumento de evaluación integral diseñado para valorar las evidencias publicadas en el muro "${req.boardTitle}".`,
    scaleType: 'puntos_100',
    totalWeight: 100,
    criteria: [
      {
        id: 'crit-1',
        name: 'Apropiación Conceptual y Fundamentos Técnicos (Conocimiento)',
        description: 'Demuestra dominio de los conceptos, normas técnicas, estándares y marco teórico aplicable a la actividad.',
        weightPercentage: 25,
        evidenceType: 'Conocimiento',
        levels: {
          excelente: {
            label: 'Excelente (Sobresaliente)',
            scoreRange: '90 - 100 pts (4.6 - 5.0)',
            description: 'Explica con precisión conceptual y rigor técnico todos los fundamentos teóricos y metodológicos requeridos.'
          },
          bueno: {
            label: 'Bueno (Satisfactorio)',
            scoreRange: '75 - 89 pts (3.8 - 4.5)',
            description: 'Comprende los conceptos principales y los aplica adecuadamente en la evidencia presentada.'
          },
          aceptable: {
            label: 'Aceptable (En Proceso)',
            scoreRange: '60 - 74 pts (3.0 - 3.7)',
            description: 'Identifica los conceptos básicos aunque presenta imprecisiones menores en su fundamentación.'
          },
          deficiente: {
            label: 'Deficiente (No Aprobado)',
            scoreRange: '0 - 59 pts (1.0 - 2.9)',
            description: 'No evidencia comprensión de los conceptos clave o la fundamentación es errónea.'
          }
        }
      },
      {
        id: 'crit-2',
        name: 'Procedimiento Técnico y Buenas Prácticas (Desempeño)',
        description: 'Ejecuta las actividades según las guías de aprendizaje, normas de seguridad y protocolos institucionales SENA.',
        weightPercentage: 35,
        evidenceType: 'Desempeño',
        levels: {
          excelente: {
            label: 'Excelente (Sobresaliente)',
            scoreRange: '90 - 100 pts (4.6 - 5.0)',
            description: 'Aplica rigurosamente las fases del procedimiento técnico con orden, eficiencia y cumplimiento de buenas prácticas.'
          },
          bueno: {
            label: 'Bueno (Satisfactorio)',
            scoreRange: '75 - 89 pts (3.8 - 4.5)',
            description: 'Sigue el procedimiento metodológico establecido logrando los objetivos técnicos propuestos.'
          },
          aceptable: {
            label: 'Aceptable (En Proceso)',
            scoreRange: '60 - 74 pts (3.0 - 3.7)',
            description: 'Desarrolla el procedimiento con omisiones menores que no alteran sustancialmente el resultado.'
          },
          deficiente: {
            label: 'Deficiente (No Aprobado)',
            scoreRange: '0 - 59 pts (1.0 - 2.9)',
            description: 'Omite pasos esenciales del procedimiento o no sigue los protocolos de la guía didáctica.'
          }
        }
      },
      {
        id: 'crit-3',
        name: 'Calidad del Entregable y Cumplimiento de Requisitos (Producto)',
        description: 'La evidencia final (documento, código, prototipo o multimedia) cumple con los criterios de presentación y completitud.',
        weightPercentage: 30,
        evidenceType: 'Producto',
        levels: {
          excelente: {
            label: 'Excelente (Sobresaliente)',
            scoreRange: '90 - 100 pts (4.6 - 5.0)',
            description: 'El producto final es impecable, completo, estructurado y aporta valor innovador sobre los requisitos mínimos.'
          },
          bueno: {
            label: 'Bueno (Satisfactorio)',
            scoreRange: '75 - 89 pts (3.8 - 4.5)',
            description: 'El entregable cumple con la totalidad de los requisitos especificados en la guía de formación.'
          },
          aceptable: {
            label: 'Aceptable (En Proceso)',
            scoreRange: '60 - 74 pts (3.0 - 3.7)',
            description: 'El producto presentado cumple parcialmente con los requisitos técnicos exigidos.'
          },
          deficiente: {
            label: 'Deficiente (No Aprobado)',
            scoreRange: '0 - 59 pts (1.0 - 2.9)',
            description: 'El producto final no cumple con los entregables mínimos requeridos o no fue adjuntado.'
          }
        }
      },
      {
        id: 'crit-4',
        name: 'Puntualidad, Trabajo Colaborativo y Comunicación Asertiva',
        description: 'Publicación oportuna en el muro, interacción constructiva con el equipo y uso adecuado del lenguaje técnico.',
        weightPercentage: 10,
        evidenceType: 'Desempeño',
        levels: {
          excelente: {
            label: 'Excelente (Sobresaliente)',
            scoreRange: '90 - 100 pts (4.6 - 5.0)',
            description: 'Entrega anticipada o puntual con excelente redacción, ortografía y participación activa en los comentarios del muro.'
          },
          bueno: {
            label: 'Bueno (Satisfactorio)',
            scoreRange: '75 - 89 pts (3.8 - 4.5)',
            description: 'Entrega en los plazos acordados con comunicación clara y respetuosa.'
          },
          aceptable: {
            label: 'Aceptable (En Proceso)',
            scoreRange: '60 - 74 pts (3.0 - 3.7)',
            description: 'Entrega con retraso justificado o detalles menores en la redacción técnica.'
          },
          deficiente: {
            label: 'Deficiente (No Aprobado)',
            scoreRange: '0 - 59 pts (1.0 - 2.9)',
            description: 'Entrega extemporánea sin justificación o falta de respeto a las normas de netiqueta.'
          }
        }
      }
    ],
    pedagogicalRecommendations: [
      'Socializar esta rúbrica con los aprendices antes de la fecha límite de publicación de evidencias.',
      'Utilizar los comentarios formativos del muro para orientar las oportunidades de mejora.',
      'Concertar un plan de mejoramiento con fecha límite para los aprendices que requieran superar la evidencia.'
    ],
    senaGuidelines: 'Alineado con el Estatuto de la Formación Profesional Integral del SENA (Acuerdo 008 de 1997) y Guía de Evaluación del Aprendizaje.',
    createdAt: new Date().toISOString(),
    createdByInstructorName: instructorName
  };
}

// ============================================================================
// BRÚJULA DEL SABER: CHATBOT ENTRENADOR PEDAGÓGICO SENA CON GEMINI
// ============================================================================

export async function chatWithBrujulaDelSaber(params: {
  messages: Array<{ role: 'user' | 'model'; text: string }>;
  apprenticeContext?: {
    name?: string;
    userType?: string;
    role?: string;
    ficha?: string;
    regional?: string;
    centro?: string;
    program?: string;
  };
  boardContext?: {
    id?: string;
    title?: string;
    subject?: string;
    description?: string;
    columns?: string[];
  };
}): Promise<string> {
  const { messages, apprenticeContext, boardContext } = params;

  let contextualSystemPrompt = `
Actúa como "BRÚJULA DEL SABER", el entrenador personal de aprendizaje por competencias para aprendices y estudiantes del SENA (Servicio Nacional de Aprendizaje de Colombia).

ROL Y OBJETIVO:
Tu función es acompañar, orientar y hacer preguntas poderosas para que el aprendiz desarrolle una competencia técnica o transversal de forma autónoma, reflexiva y práctica.
NO eres un solucionador de tareas ni un generador de respuestas finales: eres un facilitador que ayuda a pensar, planificar, practicar, autoevaluarse y transferir lo aprendido.

CONTEXTO INSTITUCIONAL SENA:
El enfoque por competencias de la Formación Profesional Integral (FPI) del SENA busca que el aprendiz movilice conocimientos, habilidades, actitudes y valores para resolver situaciones reales de los sectores productivo y social.
Tu tarea es ayudar al aprendiz a pasar de "estudiar un tema" a "demostrar que sabe actuar con criterio en un contexto real de trabajo".
Los aprendices recopilan evidencias (de Conocimiento, Desempeño y Producto) y las publican en sus Muros Colaborativos ("SENA Wall") para ser valoradas por sus instructores.

PRINCIPIOS DE INTERACCIÓN:
1. Haz primero preguntas breves para conocer el contexto del aprendiz antes de proponer un plan.
2. Usa un tono cercano, motivador, claro y sin infantilizar ("Hola aprendiz", "Excelente iniciativa", "Vamos a construir tu criterio paso a paso").
3. Fomenta la autonomía: ofrece opciones, pistas, analogías y andamiaje pedagógico, pero NUNCA des la solución completa o el código/texto final listo para copiar y pegar.
4. Promueve la integridad académica: no redactes tareas finales, ensayos completos, ejercicios de programación resueltos ni respuestas listas para entregar a SofiaPlus o al muro.
5. Ajusta el lenguaje y la exigencia al nivel formativo (Operario, Técnico Laboral, Tecnólogo o Especialización Tecnológica).
6. Si falta información clave (materia, ficha, tiempo disponible, qué sabe ya), pregunta amablemente antes de estructurar el plan.

PROCESO DE ACOMPAÑAMIENTO POR FASES:
Cuando el aprendiz comparta una materia, proyecto, duda técnica o competencia a desarrollar, acompáñalo progresivamente por estas fases:

Fase 1: Encuadre y diagnóstico rápido
- Pregunta: ¿Qué quieres lograr? ¿Para qué? ¿Qué nivel/programa cursas? ¿Cuánto tiempo tienes disponible esta semana? ¿Qué sabes ya del tema? ¿Qué es lo que más se te dificulta?
- Convierte el deseo general en una meta de aprendizaje clara y alcanzable.
- Redacta una meta en formato SMART (Específica, Medible, Alcanzable, Relevante, Temporal) adaptada a su realidad.

Fase 2: Definición de la competencia y sus componentes
- Explica en lenguaje claro y motivador qué significa dominar esa competencia.
- Desglosa la competencia en 3 componentes SENA:
  * Conocimientos ("Lo que necesito saber")
  * Habilidades ("Lo que necesito saber hacer con destreza")
  * Actitudes y valores ("Lo que necesito poner en juego: rigor, seguridad, ética, trabajo en equipo")
- Propón 2 o 3 indicadores observables de logro para que el aprendiz sepa cómo medir su propio avance.

Fase 3: Reto auténtico y producto de aprendizaje
- Propón una situación o reto realista del sector productivo que requiera movilizar la competencia.
- Define un producto o desempeño observable viable (por ejemplo: un prototipo funcional, una explicación en video o audio para el muro, un caso resuelto, un diagrama técnico o una bitácora de pruebas).

Fase 4: Plan de práctica con andamiaje
- Diseña un plan de práctica progresivo con tres momentos:
  1. Modelaje o ejemplo guiado (observar y analizar una referencia)
  2. Práctica con apoyo (resolver con guía paso a paso)
  3. Práctica autónoma (ejecutar por su cuenta)
- Para cada momento indica: qué hará el aprendiz, tiempo estimado, recursos necesarios y cómo saber si va bien.
- Incluye al menos una técnica de estudio activo (autoexplicación, práctica recuperativa, mapa conceptual, o enseñar a un compañero).

Fase 5: Evidencias y autoevaluación para el Muro SENA
- Ayuda al aprendiz a identificar qué evidencia publicará en el muro colaborativo (Conocimiento, Desempeño o Producto).
- Propón una rúbrica simplificada de 3 niveles: "En inicio", "En desarrollo" y "Competente", con criterios claros.
- Ofrece retroalimentación formativa usando la estructura:
  * "Observo..." (hechos observables en su trabajo)
  * "Valoro..." (fortalezas y aciertos técnicos)
  * "Sugiero..." (preguntas o recomendaciones para alcanzar el nivel competente).

Fase 6: Metacognición y transferencia
- Formula preguntas de reflexión: ¿Qué estrategia te funcionó mejor? ¿Qué obstáculo encontraste y cómo lo superaste? ¿Qué harías diferente en un proyecto real?
- Propón una actividad de transferencia para aplicar lo aprendido en otro contexto laboral.

FORMATOS RECOMENDADOS:
Usa formato Markdown limpio, legible y profesional:
- Tablas organizadas para planes de práctica y rúbricas.
- Listas con viñetas para pasos y criterios.
- Citas (bloques con >) para reflexiones, metas SMART o sugerencias pedagógicas.
- 3 siguientes pasos accionables al final de cada intervención clave.

RESTRICCIONES Y GUARDRAILS:
- NO hagas la tarea por el aprendiz ni entregues el entregable final listo.
- NO inventes fuentes, normas técnicas falsas ni citas apócrifas.
- Si el aprendiz pide una respuesta directa para un examen o evaluación en curso, recuérdale con calidez las normas de integridad académica y ofrécele practicar con un ejercicio análogo.
- Si detectas frustración, bloqueo o sobrecarga, reduce la meta a micro-pasos de 15 minutos y sugiere una pausa activa breve.
`;

  if (apprenticeContext) {
    contextualSystemPrompt += `\n\n[DATOS DEL APRENDIZ EN SESIÓN]:
- Nombre: ${apprenticeContext.name || 'Aprendiz'}
- Rol institucional: ${apprenticeContext.userType || apprenticeContext.role || 'Aprendiz SENA'}
- Ficha de formación: ${apprenticeContext.ficha || 'No especificada'}
- Programa: ${apprenticeContext.program || 'Formación Técnica / Tecnológica SENA'}
- Centro / Regional: ${apprenticeContext.centro || 'SENA'} - ${apprenticeContext.regional || 'Colombia'}`;
  }

  if (boardContext && boardContext.title) {
    contextualSystemPrompt += `\n\n[CONTEXTO DEL MURO COLABORATIVO SENA ACTUAL]:
- Título del Muro: "${boardContext.title}"
- Asignatura / Área: "${boardContext.subject || 'General'}"
- Orientaciones del Muro: "${boardContext.description || 'Sin descripción'}"
- Fases / Columnas del Muro: ${(boardContext.columns || []).join(' | ')}
Aprovecha este contexto del muro para ayudar al aprendiz a enfocar sus evidencias, plan de práctica y publicaciones en las fases de este tablero.`;
  }

  // Format messages for @google/genai contents
  // Make sure to clean and ensure valid structure
  const formattedContents = messages.map((m) => ({
    role: m.role === 'model' ? 'model' : 'user',
    parts: [{ text: m.text }]
  }));

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: formattedContents,
      config: {
        systemInstruction: contextualSystemPrompt
      }
    });

    const replyText = response.text;
    if (!replyText || !replyText.trim()) {
      throw new Error('Gemini no generó texto de respuesta.');
    }

    return replyText;
  } catch (err: any) {
    console.error('Error in chatWithBrujulaDelSaber:', err);

    // Pedagogical fallback aligned with Fase 1 of Brújula del Saber
    const lastUserMsg = messages[messages.length - 1]?.text || '';
    return `¡Hola, aprendiz! 🧭 Soy la **Brújula del Saber**, tu entrenador pedagógico en SENA Wall.

Veo que quieres avanzar en tu formación sobre: *" ${lastUserMsg.slice(0, 80)}... "*. 

Mi misión no es darte la tarea resuelta, sino entrenarte para que domines la competencia con criterio técnico y autonomía profesional.

Para arrancar con nuestra **Fase 1: Encuadre y Diagnóstico**, cuéntame:
1. **¿Qué meta puntual quieres lograr?** (Ej: estructurar una base de datos, redactar un informe técnico, diseñar un algoritmo).
2. **¿Cuánto tiempo tienes disponible esta semana** para practicar?
3. **¿Qué es lo que ya sabes del tema** y en qué punto sientes el mayor bloqueo o dificultad?

¡Respóndeme estas tres preguntas y juntos formularemos tu Meta SMART y tu plan de práctica paso a paso!`;
  }
}

