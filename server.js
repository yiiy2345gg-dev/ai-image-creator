require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_req, res) => {
  res.json({ ok: true, message: "الخادم يعمل" });
});

app.post("/generate", async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: "لم يتم إعداد مفتاح API على الخادم. أضِفه في متغير OPENAI_API_KEY."
      });
    }

    const prompt = typeof req.body.prompt === "string" ? req.body.prompt.trim() : "";
    const style = typeof req.body.style === "string" ? req.body.style : "realistic";

    if (!prompt) {
      return res.status(400).json({ error: "اكتب وصف الصورة أولاً." });
    }
    if (prompt.length > 4000) {
      return res.status(400).json({ error: "الوصف طويل جداً. اختصره إلى 4000 حرف." });
    }

    const styles = {
      realistic: "Photorealistic style. ",
      anime: "Anime illustration style. ",
      "3d": "High-quality 3D render style. ",
      cartoon: "Colorful cartoon illustration style. ",
      fantasy: "Fantasy concept art style. "
    };

    const finalPrompt = (styles[style] || "") + prompt;

    const apiResponse = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-image-2.6-flare",
        prompt: finalPrompt,
        size: "1024x1024",
        n: 1
      })
    });

    const raw = await apiResponse.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      console.error("Unexpected API response:", raw.slice(0, 500));
      return res.status(502).json({
        error: "خدمة الصور أرجعت استجابة غير مفهومة. تحقق من إعداد الخادم وحاول لاحقاً."
      });
    }

    if (!apiResponse.ok) {
      console.error("Image API error:", data);
      const message = data?.error?.message || `فشل الطلب (HTTP ${apiResponse.status}).`;
      return res.status(apiResponse.status).json({ error: message });
    }

    const image = data?.data?.[0]?.b64_json;
    if (!image) {
      return res.status(502).json({
        error: "انتهى الطلب لكن لم تصل بيانات الصورة. حاول مرة أخرى."
      });
    }

    return res.json({ image });
  } catch (error) {
    console.error("Server error:", error);
    return res.status(500).json({
      error: "حدث خطأ داخل الخادم. راجع سجلات التشغيل وحاول مرة أخرى."
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`AI Image Creator running on port ${PORT}`);
});
