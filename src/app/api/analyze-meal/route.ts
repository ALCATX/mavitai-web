import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY ausente no .env.local.' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { imageBase64, mimeType } = body;

    if (!imageBase64) {
      return NextResponse.json(
        { error: 'Nenhuma imagem foi enviada.' },
        { status: 400 }
      );
    }

    const cleanBase64 = String(imageBase64).replace(
      /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
      ''
    );

    const prompt =
      'Analise os alimentos desta imagem usando porções médias visuais consistentes. O campo healthScore deve ser um número inteiro de 0 a 100 (nunca de 0 a 10), coerente com a qualidade e o equilíbrio nutricional do prato e com o texto de summary (por exemplo: refeições equilibradas com proteína magra, fibras e vegetais tendem a ficar entre 75 e 95; refeições muito calóricas ou ultraprocessadas ficam mais baixas). Retorne APENAS um JSON válido neste formato exato (números inteiros, sem markdown e sem texto extra): {"mealName": "string", "calories": 0, "protein": 0, "carbs": 0, "fat": 0, "healthScore": 0, "summary": "string"}';

    const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
    let lastErrorMessage = 'Falha ao comunicar com a API Gemini.';

    for (const modelName of modelsToTry) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType || 'image/jpeg',
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0,
          },
        }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        lastErrorMessage =
          payload?.error?.message || `HTTP ${response.status} em ${modelName}`;
        console.warn(`-> [BACKEND] Erro em ${modelName}:`, lastErrorMessage);
        continue;
      }

      const text: string =
        payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';

      if (!text) {
        lastErrorMessage = `Resposta vazia do modelo ${modelName}`;
        continue;
      }

      const jsonCleaned = text
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();

      const data = JSON.parse(jsonCleaned);
      return NextResponse.json(data);
    }

    return NextResponse.json({ error: lastErrorMessage }, { status: 500 });
  } catch (error: any) {
    console.error('-> [ERRO NO BACKEND /api/analyze-meal]:', error);
    const causeMsg = error?.cause?.message ? ` (${error.cause.message})` : '';
    return NextResponse.json(
      {
        error: `${error?.message || 'Erro interno ao analisar imagem.'}${causeMsg}`,
      },
      { status: 500 }
    );
  }
}