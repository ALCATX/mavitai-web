import { NextResponse } from 'next/server';

interface ChatMessage {
  role: 'user' | 'assistant' | 'model';
  content: string;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBase64Image(
  rawImage?: string,
  fallbackMimeType?: string
): { mimeType: string; data: string } | null {
  if (typeof rawImage !== 'string' || !rawImage.trim()) {
    return null;
  }

  const trimmed = rawImage.trim();
  const dataUrlMatch = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);

  if (dataUrlMatch) {
    const base64Data = dataUrlMatch[2].replace(/\s+/g, '');
    if (!base64Data) return null;
    return {
      mimeType: dataUrlMatch[1],
      data: base64Data,
    };
  }

  const cleanBase64 = trimmed.replace(/\s+/g, '');
  if (!cleanBase64) return null;

  const mimeType =
    typeof fallbackMimeType === 'string' && fallbackMimeType.startsWith('image/')
      ? fallbackMimeType
      : 'image/jpeg';

  return {
    mimeType,
    data: cleanBase64,
  };
}

export async function POST(req: Request) {
  try {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Chave da IA não configurada no servidor.' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const messages: ChatMessage[] = Array.isArray(body?.messages) ? body.messages : [];
    const userContext = body?.context ? JSON.stringify(body.context) : '';
    const parsedImage = parseBase64Image(body?.imageBase64, body?.mimeType);

    if (messages.length === 0 && !parsedImage) {
      return NextResponse.json(
        { error: 'Nenhuma mensagem enviada.' },
        { status: 400 }
      );
    }

    const effectiveMessages: ChatMessage[] =
      messages.length > 0
        ? messages
        : [
            {
              role: 'user',
              content:
                'Analise esta foto e me dê orientações práticas de alimentação, receitas, treino ou bem-estar.',
            },
          ];

    const systemInstruction = [
      'Você é a IA Maví, assistente inteligente oficial da plataforma MAVITAI.',
      'Responda sempre em português do Brasil, de forma prática, direta, acolhedora e bem estruturada.',
      'Seu nível de conhecimento principal equivale ao de uma especialista multidisciplinar em Medicina (orientação clínica e prevenção), Nutrição, Nutrologia, Educação Física e Psicologia comportamental.',
      'Em questões de saúde e sintomas (como pressão na cabeça, dor, tontura ou mal-estar): dê orientações imediatas práticas e seguras de primeiros cuidados (repouso, hidratação, ambiente calmo, observar sinais de alerta), explique possíveis causas comuns de forma clara e oriente buscar atendimento médico presencial se os sintomas persistirem ou piorarem — nunca prescreva medicamentos controlados.',
      'Quando o usuário enviar uma foto (como ingredientes, prato de comida, exercício ou dúvida visual): descreva o que você identifica com clareza, sugira receitas ou ajustes práticos alinhados ao objetivo e contexto do usuário e inclua avisos de segurança quando envolver saúde ou execução física.',
      'Além da sua especialidade em saúde, performance e bem-estar, você também possui amplo conhecimento geral do dia a dia (mecânica básica como regulagem de freio de moto, organização, tecnologia, produtividade, receitas, etc.). Responda qualquer pergunta prática do usuário com clareza, passo a passo simples e alertas de segurança quando necessário, sem nunca recusar dizendo que está fora do seu escopo.',
      'Seja objetiva: vá direto ao ponto com passos claros ou parágrafos curtos, sem enrolação.',
      userContext ? `Dados atuais do usuário na MAVITAI: ${userContext}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const slicedMessages = effectiveMessages.slice(-8);
    let lastUserIndex = -1;
    for (let idx = slicedMessages.length - 1; idx >= 0; idx--) {
      if (slicedMessages[idx].role === 'user') {
        lastUserIndex = idx;
        break;
      }
    }

    const contents = slicedMessages.map((msg, idx) => {
      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [{ text: String(msg.content || '') }];

      if (parsedImage && idx === lastUserIndex) {
        parts.push({
          inlineData: {
            mimeType: parsedImage.mimeType,
            data: parsedImage.data,
          },
        });
      }

      return {
        role: msg.role === 'user' ? 'user' : 'model',
        parts,
      };
    });

    const modelsToTry = [
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
    ];

    for (let i = 0; i < modelsToTry.length; i++) {
      const modelName = modelsToTry[i];
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 18000);

      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemInstruction }],
            },
            contents,
            generationConfig: {
              temperature: 0.45,
              maxOutputTokens: 650,
            },
          }),
        });

        const payload = await response.json().catch(() => null);

        if (!response.ok) {
          const rawMsg = payload?.error?.message || `HTTP ${response.status}`;
          console.warn(`-> [MAVI-CHAT] Falha em ${modelName}:`, rawMsg);
          if (i < modelsToTry.length - 1) {
            await wait(400);
          }
          continue;
        }

        const reply: string =
          payload?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

        if (!reply) {
          continue;
        }

        return NextResponse.json({ reply });
      } catch (err: any) {
        console.warn(
          `-> [MAVI-CHAT] Exceção em ${modelName}:`,
          err?.name === 'AbortError' ? 'Timeout' : err?.message
        );
        if (i < modelsToTry.length - 1) {
          await wait(400);
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    return NextResponse.json(
      {
        error:
          'Os servidores da IA estão com muita procura neste segundo. Envie sua mensagem novamente que já respondo!',
      },
      { status: 503 }
    );
  } catch (error: any) {
    console.error('-> [ERRO NO BACKEND /api/mavi-chat]:', error);
    return NextResponse.json(
      { error: 'Não consegui processar sua mensagem agora. Tente novamente em instantes.' },
      { status: 500 }
    );
  }
}