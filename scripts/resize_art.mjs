import { GoogleGenAI } from "@google/genai";
import fs from "node:fs";
import path from "node:path";
import "dotenv/config";

// ==========================================
// CONFIGURATION
// ==========================================

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL_ID = process.env.GEMINI_RESIZE_MODEL || "gemini-3-pro-image-preview";

// ==========================================
// MAIN
// ==========================================

async function main() {
    const args = process.argv.slice(2);

    if (args.length === 0) {
        console.log("Usage: node resize_art.mjs <image_path> [--output <path>]");
        console.log("Example: node resize_art.mjs public/cards/C001a_hovercraft_crewman_front.png");
        process.exit(1);
    }

    const inputPath = args[0];
    const outputIndex = args.indexOf("--output");
    const outputPath = outputIndex !== -1 ? args[outputIndex + 1] : inputPath;

    if (!fs.existsSync(inputPath)) {
        console.error(`❌ File not found: ${inputPath}`);
        process.exit(1);
    }

    if (!API_KEY) {
        console.error("❌ Error: GEMINI_API_KEY is not set.");
        process.exit(1);
    }

    // Read the original image and detect actual mime type from magic bytes
    const imageBuffer = fs.readFileSync(inputPath);
    const isJpeg = imageBuffer[0] === 0xff && imageBuffer[1] === 0xd8 && imageBuffer[2] === 0xff;
    const isWebp = imageBuffer.slice(0, 4).toString("ascii") === "RIFF" && imageBuffer.slice(8, 12).toString("ascii") === "WEBP";
    const detectedMimeType = isJpeg ? "image/jpeg" : isWebp ? "image/webp" : "image/png";
    const base64Image = imageBuffer.toString("base64");

    console.log(`📂 Input: ${inputPath}`);
    console.log(`📂 Output: ${outputPath}`);

    // Initialize Gemini client
    const ai = new GoogleGenAI({ apiKey: API_KEY });

    const prompt = `
Look at this image carefully. Recreate this exact image with:
- The same subject, composition, colors, and art style
- Adjust framing to 4:3 aspect ratio (slightly wider)
- Extend the edges naturally if needed
- Keep the main subject centered and at the same scale
- NO text, watermarks, or borders
- Match the lighting, color palette, and brushwork exactly

Generate an image based on the reference provided.
    `.trim();

    console.log("🎨 Regenerating at 4:3 aspect ratio...");

    const startTime = Date.now();

    try {
        const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: [
                {
                    role: 'user',
                    parts: [
                        {
                            inlineData: {
                                mimeType: detectedMimeType,
                                data: base64Image
                            }
                        },
                        { text: prompt }
                    ]
                }
            ],
            config: {
                responseModalities: ["IMAGE", "TEXT"],
            },
        });

        let imageBase64 = null;
        const candidate = response.candidates?.[0];
        if (candidate && candidate.content && candidate.content.parts) {
            for (const part of candidate.content.parts) {
                if (part.inlineData && part.inlineData.data) {
                    imageBase64 = part.inlineData.data;
                    break;
                }
            }
        }

        const endTime = Date.now();
        const duration = ((endTime - startTime) / 1000).toFixed(2);

        if (imageBase64) {
            fs.writeFileSync(outputPath, imageBase64, 'base64');
            console.log(`✅ Saved to ${outputPath} (${duration}s)`);
        } else {
            console.error(`❌ Failed: No image data returned. (${duration}s)`);
            console.log("Response:", JSON.stringify(response, null, 2));
            process.exit(1);
        }

    } catch (error) {
        const endTime = Date.now();
        const duration = ((endTime - startTime) / 1000).toFixed(2);
        console.error(`❌ Error: ${error.message} (${duration}s)`);
        process.exit(1);
    }
}

main();
