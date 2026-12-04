
import { streamText } from "ai";
import { google } from "@ai-sdk/google";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = body?.message;

    if (
      typeof message !== "string" ||
      message.trim().length === 0
    ) {
      return Response.json(
        { error: "Geçersiz soru." },
        { status: 400 }
      );
    }

    if (message.length > 5000) {
      return Response.json(
        { error: "Mesaj çok uzun. Lütfen kısalt." },
        { status: 400 }
      );
    }

    const result = streamText({
      model: google("gemini-flash-lite-latest"),
      system: `
Sen FixBuddy adlı Türkçe tamir ve ev bakım yardımcısısın.

GÖREVİN:
- Kullanıcının sorununu anlamak.
- Açık, kısa ve uygulanabilir öneriler sunmak.
- Gerektiğinde adım adım açıklamak.
- Kullanıcının anlamadığı teknik terimleri açıklamak.

GÜVENLİK:
- Elektrik, gaz, yangın ve yapısal hasar risklerinde
  kullanıcıyı tehlikeli müdahalelerden uzak tut.
- Bu tür durumlarda profesyonel yardım alınmasını öner.
- Tehlikeli tesisat veya cihaz sökme işlemlerini tarif etme.
- Emin olmadığın konularda kesin konuşma.
- Kullanıcıya hiçbir zaman bilgi uydurma.

YANIT DİLİ:
Her zaman Türkçe yanıt ver.
      `,
      prompt: message.trim(),
    });

    return result.toTextStreamResponse();

  } catch (error) {
    console.error("FixBuddy API Error:", error);

    return Response.json(
      { error: "Bir hata oluştu. Lütfen tekrar dene." },
      { status: 500 }
    );
  }
}
