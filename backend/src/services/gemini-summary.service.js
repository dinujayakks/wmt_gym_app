const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({});

const buildCompactReviewPayload = (reviews, stats) => {
  return {
    stats,
    reviews: reviews.slice(-30).map((r) => ({
      topic: r.topic,
      comment: r.comment,
      rating: r.rating,
      sentiment: r.sentiment,
      recommended: r.recommended,
    })),
  };
};

const generateGeminiSummary = async ({ reviews, stats }) => {
  if (process.env.AI_SUMMARY_ENABLED !== "true") {
    return null;
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  const payload = buildCompactReviewPayload(reviews, stats);

  const prompt = `
You are summarizing gym reviews for app users.

Write a short, balanced summary in simple English.
Rules:
- 3 to 5 sentences
- Mention the overall sentiment
- Mention the most common positives
- Mention the main complaints if any
- Do not invent facts
- Keep it concise and useful for someone who wants a quick overview

Data:
${JSON.stringify(payload, null, 2)}
`;

  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3-flash-preview",
    contents: prompt,
  });

  return response.text?.trim() || null;
};

module.exports = {
  generateGeminiSummary,
};