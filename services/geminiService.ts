import { GoogleGenAI } from "@google/genai";
import type { Part } from "@google/genai";

// Assume API_KEY is set in the environment
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const model = 'gemini-2.5-flash';

interface ContextFilePart {
  mimeType: string;
  data: string;
}

export const solveWithGemini = async (
  question: string,
  contextFile: ContextFilePart | null
): Promise<string> => {
  let prompt: string;
  const parts: Part[] = [];

  if (contextFile) {
    // Scenario 1: User provided a context file
    prompt = `
      Eres un asistente experto en análisis de documentos. El usuario ha proporcionado un archivo y una pregunta sobre él.
      Tu tarea es responder a la pregunta del usuario basándote estricta y únicamente en el contenido del archivo proporcionado.
      Proporciona una respuesta puntual, clara y concisa en español.

      Pregunta del usuario: "${question}"
    `;
    parts.push({ inlineData: contextFile });
  } else {
    // Scenario 2: User only asked a question
    prompt = `
      Eres un tutor experto. Tu tarea es responder la pregunta del usuario de forma clara, directa y concisa en español.
      Ve al grano y proporciona la solución o explicación necesaria sin extenderte demasiado.

      Pregunta del usuario: "${question}"
    `;
  }

  parts.push({ text: prompt });

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts }],
    });
    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("No se pudo obtener una respuesta de la IA. Verifica tu conexión a internet e inténtalo de nuevo.");
  }
};
