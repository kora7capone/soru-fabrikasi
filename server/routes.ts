import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { GoogleGenAI, Modality } from "@google/genai";

// Initialize Gemini AI
const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

function buildImagePrompt(subject: string, topic: string, questionText: string): string | null {
  const text = questionText;

  if (subject === "Matematik") {
    // Extract vertex labels — NO `i` flag so [A-Z] only matches UPPERCASE letters
    // Pattern: "ABC üçgen", "ABC ikizkenar üçgen", "ABC dik üçgen" etc.
    const triangleMatch =
      text.match(/([A-Z]{3})\s+(?:[a-zçğıöşü]+\s+)*üçgen/) ||   // "ABC ... üçgen"
      text.match(/([A-Z]{3})\s*üçgen/);                            // "ABCüçgen"

    const quadMatch =
      text.match(/([A-Z]{4})\s+(?:[a-zçğıöşü]+\s+)*(paralelkenar|dörtgen|dikdörtgen|kare|yamuk)/) ||
      text.match(/([A-Z]{4})\s*(paralelkenar|dörtgen|dikdörtgen|kare|yamuk)/);

    const circleMatch = /çember|daire|çap|yarıçap/.test(text);

    // Extract measurements — only uppercase letter pairs for edge names (no i flag)
    const measurements: string[] = [];
    const edgeMeasures = text.matchAll(/\|([A-Z]{2})\|\s*=\s*([\d.,√]+\s*(?:cm|m)?)/g);
    for (const m of edgeMeasures) {
      measurements.push(`${m[1]} = ${m[2]}`);
    }
    // Extract angles from patterns like m(BAC) = 70° or m(A) = 45°
    const angleMeasures = text.matchAll(/m\(([A-Z]{1,3})\)\s*=\s*(\d+°?)/g);
    for (const m of angleMeasures) {
      measurements.push(`angle ${m[1]} = ${m[2]}`);
    }

    const measureStr = measurements.length > 0
      ? `Label these exact measurements on the figure: ${measurements.join(", ")}.`
      : "";

    if (triangleMatch) {
      const verts = triangleMatch[1].split("");
      const [A, B, C] = verts;
      const isRight = /dik\s+üçgen|m\([A-Z]\)\s*=\s*90/.test(text);
      const rightVertex = isRight ? (() => {
        const m = text.match(/m\(([A-Z])\)\s*=\s*90/);
        return m ? m[1] : B;
      })() : null;

      // Detect additional points defined ON the triangle's edges
      // Patterns: "D noktası [AB] üzerinde", "D [AB] üzerinde", "D, AB üzerinde"
      const onEdgeLines: string[] = [];
      const onEdgeRe = /([A-Z])\s+noktası\s+\[?([A-Z]{2})\]?\s+üzerinde/g;
      for (const m of text.matchAll(onEdgeRe)) {
        onEdgeLines.push(`Point ${m[1]} lies on edge ${m[2]} (mark it with a dot and label "${m[1]}")`);
      }
      // Also match "[DE] // [BC]" style parallel line info
      const parallelLines: string[] = [];
      const parallelRe = /\[?([A-Z]{2})\]?\s*\/\/\s*\[?([A-Z]{2})\]?/g;
      for (const m of text.matchAll(parallelRe)) {
        parallelLines.push(`Draw segment ${m[1]} parallel to ${m[2]}`);
      }
      // Collect all unique uppercase single letters mentioned in edge/point notation
      const allPoints = new Set<string>([A, B, C]);
      for (const m of text.matchAll(/\|([A-Z])\||\|([A-Z]{2})\||([A-Z])\s+noktası|\[([A-Z]{2})\]/g)) {
        const match = m[1] || m[3];
        const pair = m[2] || m[4];
        if (match) allPoints.add(match);
        if (pair) { allPoints.add(pair[0]); allPoints.add(pair[1]); }
      }
      // Extra points beyond A, B, C
      const extraPoints = [...allPoints].filter(p => ![A, B, C].includes(p));

      const extraStr = extraPoints.length > 0
        ? `\nExtra points to mark (with dots and labels): ${extraPoints.join(", ")}\n${onEdgeLines.join("\n")}`
        : "";
      const parallelStr = parallelLines.length > 0
        ? `\nParallel segments: ${parallelLines.join("; ")}`
        : "";

      return `Draw a clean, accurate geometry figure for a Turkish high school math exam.
CRITICAL: Use EXACTLY the vertex and point labels listed below — no other letters.
Main triangle vertices:
- Top vertex: "${A}"
- Bottom-left vertex: "${B}"
- Bottom-right vertex: "${C}"
${isRight && rightVertex ? `- Right-angle square at vertex "${rightVertex}"` : ""}
${extraStr}${parallelStr}
${measureStr}
Style: clean thin black lines, white background, bold capital letter labels next to each point.
DO NOT add any unlisted letters or points.`;
    }

    if (quadMatch) {
      const verts = quadMatch[1].split("");
      const [A, B, C, D] = verts;
      const shape = quadMatch[2] || "dörtgen";
      return `Draw a clean, accurate ${shape} for a Turkish high school math exam.
CRITICAL: Use EXACTLY these vertex labels and no others.
- Top-left vertex: "${A}"
- Top-right vertex: "${B}"
- Bottom-right vertex: "${C}"
- Bottom-left vertex: "${D}"
${measureStr}
Style: clean thin black lines, white background, bold capital letter labels.
DO NOT add any extra vertices or labels beyond the four listed above.`;
    }

    if (circleMatch) {
      const centerMatch = text.match(/merkez(?:i)?\s+([A-Z])/i);
      const center = centerMatch ? centerMatch[1] : "O";
      return `Draw a clean circle for a Turkish math exam.
EXACT REQUIREMENTS:
- Draw ONLY a circle with center point labeled "${center}"
- ${measureStr}
- If radius is mentioned, draw a single radius line from center to edge with its label
- Use clean thin black lines on pure white background
- Do NOT add any extra elements not mentioned above`;
    }

    // Generic math — no diagram needed for purely algebraic questions
    const hasShape = /üçgen|kare|dikdörtgen|paralelkenar|daire|çember|koordinat|grafik|vektör/.test(text);
    if (!hasShape) return null;

    return `Draw a minimal, clean mathematical diagram for this Turkish high school problem:
"${text.substring(0, 150)}"
RULES:
- White background, black lines only
- Label ONLY the points/shapes explicitly named in the problem text
- No extra annotations, no text explanations, no answer shown`;
  }

  if (subject === "Fizik") {
    const hasForce = /kuvvet|newton|sürtünme|ivme|ağırlık|gerilme|yay/.test(text);
    const hasCircuit = /devre|direnç|akım|voltaj|kondansatör|pil/.test(text);
    const hasMotion = /hız|ivme|konum|yol|zaman|grafik/.test(text);

    if (hasForce) {
      return `Draw a clean physics force diagram for a Turkish high school exam.
Problem summary: "${text.substring(0, 120)}"
RULES:
- Show only the object (a simple rectangle or circle) and force arrows
- Label each arrow with the force name mentioned in the problem (e.g. F, N, mg, f)
- White background, black arrows and labels
- No extra elements, no text explanations`;
    }
    if (hasCircuit) {
      return `Draw a clean electrical circuit diagram for a Turkish high school exam.
Problem summary: "${text.substring(0, 120)}"
RULES:
- Use standard circuit symbols (battery, resistors, wires)
- Label components with values mentioned in the problem
- White background, black lines
- No extra elements`;
    }
    if (hasMotion) {
      return `Draw a clean motion/velocity-time or position-time graph for a Turkish physics exam.
Problem summary: "${text.substring(0, 120)}"
RULES:
- Draw axes with labels (time on x-axis, velocity or position on y-axis)
- Show the motion described in the problem as a line/curve
- White background, black lines
- No extra elements`;
    }
    return null;
  }

  if (subject === "Biyoloji") {
    const hasCell = /hücre|mitoz|mayoz|DNA|RNA|protein|membran/.test(text);
    if (hasCell) {
      return `Draw a clean, simple biology diagram for a Turkish high school exam.
Problem summary: "${text.substring(0, 120)}"
RULES:
- Draw only the biological structure mentioned (cell, organelle, chromosome, etc.)
- Label only the parts explicitly named in the problem
- White background, black lines and labels
- Keep it minimal and accurate`;
    }
    return null;
  }

  if (subject === "Kimya") {
    const hasMolecule = /molekül|atom|bağ|orbital|elektron|Lewis|yapı/.test(text);
    if (hasMolecule) {
      return `Draw a clean chemistry diagram for a Turkish high school exam.
Problem summary: "${text.substring(0, 120)}"
RULES:
- Draw only the molecular structure or atomic model mentioned
- Label atoms with their element symbols
- White background, black lines
- No extra elements`;
    }
    return null;
  }

  if (subject === "Coğrafya") {
    return `Draw a clean, simple geography diagram or map sketch for a Turkish high school exam.
Problem summary: "${text.substring(0, 120)}"
RULES:
- Sketch only the geographic feature mentioned (river, mountain, climate zone, etc.)
- Add minimal labels matching the problem text
- White background, black lines
- No extra elements`;
  }

  return null;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.post(api.questions.generate.path, async (req, res) => {
    try {
      const input = api.questions.generate.input.parse(req.body);
      
      // Determine curriculum based on grade
      const isMaarif = ["9", "10"].includes(input.grade);
      const curriculumNote = isMaarif 
        ? "(MEB 2025-2026 Maarif Model Müfredatı kullan)"
        : "(MEB 2025-2026 Standart Ulusal Müfredatı kullan)";
      
      // Difficulty level mapping
      const difficultyMap: Record<string, string> = {
        easy: "KOLAY (temel kavramları ölçen, doğrudan formül veya tanım uygulaması)",
        medium: "ORTA (birden fazla adım gerektiren, kavramları birleştiren)",
        hard: "ZOR (ileri düzey, birden fazla kavramı birleştiren, AYT/olimpiyat seviyesi)",
      };
      const difficultyLabel = difficultyMap[input.difficulty] || difficultyMap.medium;

      // Subject-specific example questions to guide AI quality
      const subjectExamples: Record<string, string> = {
        "Matematik": `
GERÇEK TYT/AYT SORU ÖRNEKLERİ - Bu kalitede sorular üret:

Örnek 1 (Üçgenler):
ABC üçgeninde |AB| = 6 cm, |BC| = 8 cm ve |AC| = 10 cm'dir. Bu üçgenin iç çemberinin yarıçapı kaç cm'dir?
A) 1
B) 2
C) 3
D) 4
E) 5
[CEVAP: B] [ÇÖZÜM: s = (6+8+10)/2 = 12, Alan = √(12·6·4·2) = 24, r = Alan/s = 24/12 = 2 cm]

Örnek 2 (Dörtgenler):
ABCD paralelkenarında |AB| = 5, |AD| = 7 ve cos(DAB) = 3/5 ise bu paralelkenarın alanı kaçtır?
A) 24
B) 28
C) 32
D) 35
E) 40
[CEVAP: B] [ÇÖZÜM: sin(DAB) = 4/5, Alan = |AB| × |AD| × sin(A) = 5 × 7 × 4/5 = 28]`,

        "Fizik": `
GERÇEK TYT/AYT SORU ÖRNEKLERİ - Bu kalitede sorular üret:

Örnek 1 (Newton Yasaları):
Kütlesi 4 kg olan bir cisim yatay düzlemde 3 m/s² ivmeyle hareket ettiriliyor. Cisim ile zemin arasındaki sürtünme katsayısı 0,2 ise uygulanan net kuvvet kaç N'dur? (g = 10 m/s²)
A) 4
B) 8
C) 12
D) 16
E) 20
[CEVAP: D] [ÇÖZÜM: Sürtünme = 0,2 × 4 × 10 = 8 N, Net F = ma = 4 × 3 = 12 N, Toplam F = 12 + 8 = 20 N... Hayır, net kuvvet = ma = 12 N... tekrar: F_net = ma = 4 × 3 = 12 N sürtünme dahil olduğundan F_uygulanan = 20 N]`,

        "Kimya": `
GERÇEK TYT/AYT SORU ÖRNEKLERİ - Bu kalitede sorular üret:

Örnek 1 (Mol Kavramı):
0,5 mol SO3 bileşiğinde kaç tane oksijen atomu vardır? (Avogadro sayısı = 6 × 10^23)
A) 3 × 10^23
B) 6 × 10^23
C) 9 × 10^23
D) 12 × 10^23
E) 18 × 10^23
[CEVAP: C] [ÇÖZÜM: SO3'te 3 oksijen var. 0,5 mol SO3 × 3 = 1,5 mol O atomu. 1,5 × 6 × 10^23 = 9 × 10^23]`,

        "Biyoloji": `
GERÇEK TYT/AYT SORU ÖRNEKLERİ - Bu kalitede sorular üret:

Örnek 1 (Hücre Bölünmesi):
Diploid (2n = 8) bir hücre mayoz bölünme geçirdiğinde, telofaz I evresindeki bir hücrede kaç tane kromatit bulunur?
A) 4
B) 8
C) 16
D) 24
E) 32
[CEVAP: C] [ÇÖZÜM: Mayoz I sonrası her hücre n=4 kromozom içerir, her kromozom 2 kardeş kromatit taşır. 4 × 2 = 8... Telofaz I'de henüz bölünme tamamlanmadı, hücre 2n=8 kromozom 16 kromatit taşır]`,
      };

      const examExamples = subjectExamples[input.subject] || "";

      // Generate questions
      const questionPrompt = `Sen Türkiye'deki TYT/AYT sınavlarına hazırlık yapan ${input.grade}. sınıf öğrencileri için soru yazan deneyimli bir Türk eğitimcisisin. ${input.subject} dersi "${input.topic}" konusundan ${input.count} adet gerçekçi, sınav kalitesinde 5 şıklı soru üret. ${curriculumNote}

ZORLUK SEVİYESİ: ${difficultyLabel}
Tüm soruların zorluk seviyesi bu tanıma uygun olsun.
${examExamples}

SORU KALİTESİ KURALLARI:
- Sorular TAMAMEN yukarıdaki örnekler gibi gerçek TYT/AYT sınavından çıkmış gibi olsun
- Sayısal değerler, kenar uzunlukları, açılar, birimler gerçekçi ve tutarlı olsun
- "${input.topic}" konusunu doğrudan ölçen, konuya odaklı sorular yaz
- Şıklar birbirine yakın ve mantıklı değerlerde olsun (yaygın hataları yansıtsın)
- Soru kökü net, tek anlama gelir, Türkçe dilbilgisi kurallarına uygun olsun
- ASLA "Aşağıdakilerden hangisi doğrudur?" gibi genel sorular yazma; somut sayısal/kavramsal sorular yaz

FORMAT KURALLARI - KESİNLİKLE UYULMASI ZORUNLU:
- Her soruyu sadece "1." "2." şeklinde numaralandır, satır başında
- 5 şık olsun: A) B) C) D) E) - HER ŞIK AYRI SATIRDA başlasın
- Şıkların başına ASLA ** veya * gibi markdown karakteri YAZMA
- Matematiksel semboller kullan: √ × ÷ ≤ ≥ ≠ π ∞ °
- Kesirler için: a/b formatı kullan (örn: 3/4, 2/5)
- Üssü için: ^ kullan (örn: x^2, 10^3)
- LaTeX, dolar işareti ($) veya \\frac gibi kodlar KESİNLİKLE YAZMA
- Şıklardan sonra hemen altına şu etiketi ekle:
  [CEVAP: X] [ÇÖZÜM: adım adım kısa çözüm]

ÖRNEK FORMAT:
1. ABC üçgeninde |AB| = 5 cm, |BC| = 12 cm ve |AC| = 13 cm ise bu üçgenin alanı kaç cm²'dir?
A) 24
B) 30
C) 36
D) 40
E) 60
[CEVAP: B] [ÇÖZÜM: 5² + 12² = 25 + 144 = 169 = 13², bu dik üçgendir. Alan = (5 × 12)/2 = 30 cm²]`;

      const questionResponse = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: questionPrompt }] }],
      });

      const questionFullText = questionResponse.candidates?.[0]?.content?.parts?.[0]?.text || "Soru üretilemedi.";

      // Parse questions - split by question numbers at the start of a line
      const questionBlocks = questionFullText.trim().split(/\n(?=\d+\.\s)/);
      const questions: Array<{ number: number; text: string; options: string[]; imageUrl?: string; answer?: string; solution?: string }> = [];

      for (let i = 0; i < questionBlocks.length; i++) {
        let block = questionBlocks[i].trim();
        if (!block) continue;

        const numberMatch = block.match(/^(\d+)\./);
        if (!numberMatch) continue;
        
        const number = parseInt(numberMatch[1]);
        
        // Step 1: Extract Answer and Solution tags
        let answer = "";
        let solution = "";
        const ansMatch = block.match(/\[CEVAP:\s*([A-E])\]/i);
        const solMatch = block.match(/\[ÇÖZÜM:\s*([\s\S]*?)\]/i);
        if (ansMatch) answer = ansMatch[1].toUpperCase();
        if (solMatch) solution = solMatch[1].trim();

        // Step 2: Strip markdown formatting and tags from block
        let cleanBlock = block
          .replace(/\[CEVAP:\s*[A-E]\]/gi, "")
          .replace(/\[ÇÖZÜM:[\s\S]*?\]/gi, "")
          .replace(/\*\*/g, "")   // remove bold markdown
          .replace(/\*/g, "")     // remove italic markdown
          .trim();

        // Step 3: Find where options start (first A) at start of a line)
        const optionsStartMatch = cleanBlock.match(/\n\s*A\s*[\)\.]\s*/);
        let questionBody = cleanBlock;
        let optionsSection = "";

        if (optionsStartMatch && optionsStartMatch.index !== undefined) {
          questionBody = cleanBlock.substring(0, optionsStartMatch.index).trim();
          optionsSection = cleanBlock.substring(optionsStartMatch.index).trim();
        }

        // Step 4: Extract options from options section only
        const options: string[] = [];
        const optionRegex = /^\s*([A-E])\s*[\)\.]\s*(.+)$/gm;
        let optionMatch;
        while ((optionMatch = optionRegex.exec(optionsSection)) !== null) {
          options.push(`${optionMatch[1]}) ${optionMatch[2].trim()}`);
        }

        // Step 5: Clean question body
        let displayText = questionBody
          .replace(/^\d+\.\s*/, "")
          .trim();

        if (!displayText || options.length < 2) continue;

        questions.push({
          number,
          text: displayText,
          options,
          imageUrl: undefined,
          answer,
          solution,
        });

        if (questions.length >= parseInt(input.count)) break;
      }

      // Smart image generation — only for questions that benefit from a diagram
      const imageSubjects = ["Matematik", "Fizik", "Biyoloji", "Kimya", "Coğrafya"];
      const shouldGenerateImages = imageSubjects.includes(input.subject);

      if (shouldGenerateImages) {
        const imageGenerationPromises = questions.map(async (question) => {
          try {
            const imagePrompt = buildImagePrompt(input.subject, input.topic, question.text);
            if (!imagePrompt) return;

            const imageResponse = await ai.models.generateContent({
              model: "gemini-2.5-flash-image",
              contents: [{ role: "user", parts: [{ text: imagePrompt }] }],
              config: { responseModalities: [Modality.IMAGE] },
            });

            const parts = imageResponse.candidates?.[0]?.content?.parts || [];
            const imagePart = parts.find((part: any) => part.inlineData);
            if (imagePart?.inlineData?.data) {
              const mimeType = imagePart.inlineData.mimeType || "image/png";
              question.imageUrl = `data:${mimeType};base64,${imagePart.inlineData.data}`;
            }
          } catch (imgErr) {
            console.warn(`Image generation failed for Q${question.number}:`, imgErr);
          }
        });
        await Promise.all(imageGenerationPromises);
      }

      res.json({ questions });
    } catch (err) {
      console.error("Gemini Error:", err);
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: "Geçersiz giriş verileri" });
      } else {
        res.status(500).json({ message: "Yapay zeka soru üretirken bir hata oluştu" });
      }
    }
  });

  // YouTube video search for Konu Anlatımı
  app.post(api.topic.youtube.path, async (req, res) => {
    try {
      const input = api.topic.youtube.input.parse(req.body);
      const { grade, subject, topic, searchType } = input;

      const apiKey = process.env.YOUTUBE_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ message: "YouTube API anahtarı bulunamadı" });
      }

      let url: string;

      if (searchType === "general") {
        // Genel arama — başka kanallar, Türkçe lise eğitim içeriği
        const query = encodeURIComponent(`${grade}. sınıf ${subject} ${topic} konu anlatımı`);
        url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${query}&type=video&maxResults=8&key=${apiKey}&relevanceLanguage=tr&order=relevance&videoCategoryId=27`;
      } else {
        // Kanal bazlı arama — Tonguç kanalı (12. sınıf yok)
        const channelMap: Record<string, string> = {
          "9":  "UCnMkrwpqeeUdULISjn-_NGA",  // @tonguc9
          "10": "UC-5ku9Z61IGy12z8xVeFA6g",  // @tonguc10
          "11": "UCiuFKj-SmFf8M4m1ybbftCw",  // @tonguc11
        };
        if (!channelMap[grade]) {
          return res.json({ videos: [] });
        }
        const channelId = channelMap[grade];
        const query = encodeURIComponent(`${subject} ${topic}`);
        url = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&q=${query}&type=video&maxResults=5&key=${apiKey}&relevanceLanguage=tr&order=relevance`;
      }

      const response = await fetch(url);
      if (!response.ok) {
        const errText = await response.text();
        console.error("YouTube API error:", errText);
        return res.status(500).json({ message: "YouTube arama başarısız" });
      }
      const data = await response.json() as any;

      const videos = (data.items || []).map((item: any) => ({
        videoId: item.id.videoId,
        title: item.snippet.title,
        channelTitle: item.snippet.channelTitle,
        thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url || "",
      }));

      res.json({ videos });
    } catch (err) {
      console.error("YouTube search error:", err);
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: "Geçersiz giriş verileri" });
      } else {
        res.status(500).json({ message: "YouTube arama sırasında bir hata oluştu" });
      }
    }
  });

  // AI-generated lesson notes for Konu Anlatımı
  app.post(api.topic.notes.path, async (req, res) => {
    try {
      const input = api.topic.notes.input.parse(req.body);
      const { grade, subject, topic } = input;

      const isMaarif = ["9", "10"].includes(grade);
      const curriculum = isMaarif
        ? "MEB 2025-2026 Maarif Model Müfredatı"
        : "MEB 2025-2026 Standart Ulusal Müfredatı";

      const prompt = `Sen Türk lise öğrencileri için ders notu yazan uzman bir ${subject} öğretmenisin.

${grade}. sınıf düzeyinde "${topic}" konusu için kapsamlı bir ders notu hazırla.
Müfredat: ${curriculum}

DERS NOTU FORMAT KURALLARI:
- Başlık: Konunun adı (# ile)
- Her ana bölüm için ## başlık kullan
- Önemli tanımları ve kavramları **kalın** yaz
- Formülleri açık bir şekilde yaz, örnek: A = (1/2) × taban × yükseklik
- Madde işaretleri ve numaralı listeler kullan
- Her bölümün sonuna kısa bir özet veya hatırlatma ekle
- Gerçek TYT/AYT sınav odaklı önemli noktaları vurgula
- En az 4-5 ana bölüm olsun
- LaTeX veya $ sembolü KULLANMA, formülleri düz metin olarak yaz
- Türkçe yaz

BÖLÜMLER (konuya göre uyarla):
1. Temel Tanımlar ve Kavramlar
2. Önemli Kurallar / Özellikler
3. Formüller ve Bağıntılar (varsa)
4. Çözüm Teknikleri / İpuçları
5. Sık Yapılan Hatalar
6. Sınav Odaklı Hatırlatmalar`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });

      const notes = response.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      if (!notes) {
        return res.status(500).json({ message: "Not üretilemedi" });
      }

      res.json({ notes });
    } catch (err) {
      console.error("Notes generation error:", err);
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: "Geçersiz giriş verileri" });
      } else {
        res.status(500).json({ message: "Ders notu üretilirken bir hata oluştu" });
      }
    }
  });

  return httpServer;
}
