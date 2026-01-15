
import { GoogleGenAI, Type, Modality, GenerateContentResponse } from "@google/genai";
import type { Part } from "@google/genai";
import type { GroupSectionData } from '../types';

// Create the client dynamically to ensure it uses the latest API key (e.g. after user selection)
const getAiClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      throw new Error("API_KEY is not set. Please select an API key.");
    }
    return new GoogleGenAI({ apiKey });
};

// Retry logic with exponential backoff for API calls to handle transient server errors.
const withRetry = async <T>(apiCall: () => Promise<T>, maxRetries = 8, initialDelay = 10000): Promise<T> => {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      return await apiCall();
    } catch (error: any) {
      const errorMessage = error instanceof Error ? error.message.toLowerCase() : '';
      
      const isRetryableError =
        // Rate limiting
        errorMessage.includes('429') ||
        errorMessage.includes('rate limit') ||
        errorMessage.includes('resource_exhausted') ||
        // Transient server errors
        errorMessage.includes('500') ||
        errorMessage.includes('503') ||
        errorMessage.includes('deadline expired');

      if (isRetryableError) {
        attempt++;
        if (attempt >= maxRetries) {
          throw new Error(`API call failed after ${maxRetries} attempts due to server errors. Please try again later. Original error: ${error.message}`);
        }
        // Exponential backoff with jitter
        const delay = initialDelay * Math.pow(2, attempt - 1) + Math.random() * 1000;
        console.warn(`Retryable API error encountered (${error.message}). Retrying in ${Math.round(delay / 1000)}s... (Attempt ${attempt}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        // Not a retryable error, rethrow immediately.
        console.error("Non-retryable API error:", error);
        throw error;
      }
    }
  }
  // This path should not be reachable if the logic is sound.
  throw new Error("Exited retry loop unexpectedly.");
};

/**
 * Processes an image file by resizing and compressing it.
 * This reduces payload size and improves API reliability.
 * @param file The image file to process.
 * @param maxDim The maximum width or height of the output image.
 * @param quality The JPEG quality of the output image (0 to 1).
 * @returns A promise that resolves with the base64 data and MIME type of the processed image.
 */
const processImageFile = (file: File, maxDim = 1024, quality = 0.85): Promise<{ base64: string; mimeType: string }> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            if (!event.target?.result) {
                return reject(new Error("FileReader failed to read file."));
            }
            const img = new Image();
            img.src = event.target.result as string;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    return reject(new Error('Could not get canvas context.'));
                }

                let { width, height } = img;

                if (width > height) {
                    if (width > maxDim) {
                        height = Math.round(height * (maxDim / width));
                        width = maxDim;
                    }
                } else {
                    if (height > maxDim) {
                        width = Math.round(width * (maxDim / height));
                        height = maxDim;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                ctx.drawImage(img, 0, 0, width, height);
                
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                const base64Data = dataUrl.split(',')[1];
                
                resolve({ base64: base64Data, mimeType: 'image/jpeg' });
            };
            img.onerror = (error) => reject(new Error(`Image loading failed: ${error instanceof Event ? 'Unknown error' : error}`));
        };
        reader.onerror = (error) => reject(new Error(`FileReader failed: ${error}`));
    });
};

const fileToGenerativePart = async (file: File): Promise<Part> => {
  try {
    const { base64, mimeType } = await processImageFile(file);
    return {
      inlineData: {
        mimeType: mimeType,
        data: base64,
      },
    };
  } catch (error) {
    console.error(`Failed to process file ${file.name}:`, error);
    // Rethrow to be caught by the calling function's error handling
    throw new Error(`Could not process image file: ${file.name}`);
  }
};


const getImagePartFromResponse = (response: GenerateContentResponse, action: string): { base64: string; mimeType: string } => {
    if (!response.candidates?.length || !response.candidates[0].content?.parts?.length) {
        const blockReason = response.promptFeedback?.blockReason;
        const blockMessage = response.promptFeedback?.blockReasonMessage;
        if (blockReason) {
            throw new Error(`${action} failed. The request was blocked due to: ${blockReason}. ${blockMessage || ''}`);
        }
        throw new Error(`${action} failed: The API returned an invalid or empty response.`);
    }

    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            return {
                base64: part.inlineData.data,
                mimeType: part.inlineData.mimeType,
            };
        }
    }
    throw new Error(`${action} failed: No image data was found in the API response.`);
};

export const generateConceptAndMainPrompt = async (
  productCategory: string,
  productDescription: string,
  globalReferenceFiles: File[],
  mainStageData: GroupSectionData
): Promise<{ designConcept: string, mainPrompt: string }> => {
    const allParts: Part[] = [];

    const promptText = `You are an expert creative director for a TV home shopping network. Your task is to generate a guiding Design Concept and a specific creative Prompt for the 'Main Stage' based on provided information.

**ANALYSIS INSTRUCTIONS:**
1.  **Context:** Understand the product from its Category ("${productCategory}") and Description ("${productDescription}").
2.  **Visual Blueprint (CRITICAL):** Your primary task is a deep visual analysis of the reference images provided.
    *   **Global References:** These define the fundamental architectural style, composition, color/material palette, and overall mood for the entire panoramic stage. They are the primary source of truth for the overall look.
    *   **Main Stage Detail References:** These provide specific elements (props, textures, lighting) that should appear in the central 'Main Stage' area.
3.  **SYNTHESIS & TASK:**
    *   **Part 1: Design Concept:** First, synthesize all your visual analysis into a single, evocative, and descriptive paragraph. This is the "Design Concept". It should capture the essence of the space.
    *   **Part 2: Main Stage Prompt:** Second, based on the Design Concept and the specific visual details from all reference images, write a concise, creative, high-level prompt for generating the 'Main Stage' image. This prompt should describe a head-on, frontal view that will be the focal point of the broadcast.
4.  **OUTPUT FORMAT:** Return the result as a single JSON object.`;
    
    allParts.push({ text: promptText });

    if (globalReferenceFiles.length > 0) {
        allParts.push({ text: "\n\n== GLOBAL REFERENCE IMAGES (Primary Blueprint) ==" });
        const globalImageParts = await Promise.all(globalReferenceFiles.map(file => fileToGenerativePart(file)));
        allParts.push(...globalImageParts);
    }
    if (mainStageData.referenceImages.length > 0) {
        allParts.push({ text: "\n\n== MAIN STAGE DETAIL REFERENCES ==" });
        const mainImageParts = await Promise.all(mainStageData.referenceImages.map(file => fileToGenerativePart(file)));
        allParts.push(...mainImageParts);
    }

    const response = await withRetry<GenerateContentResponse>(() => getAiClient().models.generateContent({
        model: 'gemini-3-pro-preview', // Upgraded to Gemini 3 Pro for better creative direction
        contents: { parts: allParts },
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    "designConcept": { type: Type.STRING, description: "A single paragraph describing the overall design concept." },
                    "mainPrompt": { type: Type.STRING, description: "A high-level, creative prompt for the Main Stage zone." },
                },
                required: ["designConcept", "mainPrompt"],
            }
        }
    }));

    const jsonString = response.text?.trim();
    if (!jsonString) {
      throw new Error('Concept and prompt generation failed: The API returned an empty response.');
    }
    try {
        return JSON.parse(jsonString);
    } catch (e) {
        console.error("Failed to parse JSON response:", jsonString);
        throw new Error("Failed to process the AI's response for concept generation.");
    }
};

export const generateSidePrompts = async (
  designConcept: string,
  mainStageImage: { base64: string, mimeType: string },
  sideLData: GroupSectionData,
  sideRData: GroupSectionData,
): Promise<{ side_l: string, side_r: string }> => {
    const allParts: Part[] = [];

    const promptText = `You are an AI creative director with advanced computer vision. Your task is to generate two prompts for scenes that will be placed to the left ('Side_L') and right ('Side_R') of an existing 'Main Stage' image.

**GUIDING DESIGN CONCEPT:** "${designConcept}"

**CRITICAL ANALYSIS & INSTRUCTIONS:**
1.  **Analyze the Main Stage Image (PRIMARY BLUEPRINT):** This image is your absolute source of truth for continuity. Perform a deep visual analysis to understand its:
    *   **Architecture & Perspective:** Identify all structural lines, vanishing points, and the overall spatial layout.
    *   **Lighting & Atmosphere:** Note the direction, color, and quality of light.
    *   **Style & Materials:** Identify the core design style, textures, and color palette.
2.  **Analyze Side Reference Images:** For Side_L and Side_R respectively, analyze their specific detail reference images. These provide the content for each zone (e.g., materials, textures, props, furniture).
3.  **Synthesize Prompts:** Based on your analysis, create two concise, high-level creative prompts. Each prompt must describe a scene that is a **perfect, seamless, and logical continuation** of the Main Stage image, while incorporating the specific details from its own reference images. The perspective and architectural lines **MUST** connect flawlessly.

**OUTPUT FORMAT:** Return the result as a single JSON object.`;

    allParts.push({ text: promptText });

    allParts.push({ text: "\n\n== MAIN STAGE IMAGE (Primary Blueprint) ==" });
    allParts.push({ inlineData: { data: mainStageImage.base64, mimeType: mainStageImage.mimeType } });

    if (sideLData.referenceImages.length > 0) {
        allParts.push({ text: "\n\n== SIDE_L DETAIL REFERENCES ==" });
        const sideLImageParts = await Promise.all(sideLData.referenceImages.map(file => fileToGenerativePart(file)));
        allParts.push(...sideLImageParts);
    }
     if (sideRData.referenceImages.length > 0) {
        allParts.push({ text: "\n\n== SIDE_R DETAIL REFERENCES ==" });
        const sideRImageParts = await Promise.all(sideRData.referenceImages.map(file => fileToGenerativePart(file)));
        allParts.push(...sideRImageParts);
    }
    
    const response = await withRetry<GenerateContentResponse>(() => getAiClient().models.generateContent({
        model: 'gemini-3-pro-preview', // Upgraded to Gemini 3 Pro for advanced visual analysis
        contents: { parts: allParts },
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    "side_l": { type: Type.STRING, description: `A high-level, creative prompt for the Side_L zone that seamlessly connects to the Main Stage.` },
                    "side_r": { type: Type.STRING, description: `A high-level, creative prompt for the Side_R zone that seamlessly connects to the Main Stage.` },
                },
                required: ["side_l", "side_r"],
            }
        },
    }));

    const jsonString = response.text?.trim();
     if (!jsonString) {
      throw new Error('Side prompt generation failed: The API returned an empty response.');
    }
    try {
        return JSON.parse(jsonString);
    } catch (e) {
        console.error("Failed to parse JSON response for side prompts:", jsonString);
        throw new Error("Failed to process the AI's response for side prompts.");
    }
};

const generate16x9Image = async (prompt: string): Promise<{ base64: string; mimeType: string }> => {
  const negativePromptInstruction = "The final image must NOT contain any text, words, letters, logos, watermarks, signatures, or branding elements. The scene should be purely visual.";
  const fullPrompt = `${prompt}. ${negativePromptInstruction}`;

  // Using gemini-3-pro-image-preview for high quality generation (Nano Banana Pro)
  const response = await withRetry<GenerateContentResponse>(() => getAiClient().models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: { parts: [{ text: fullPrompt }] },
    config: {
      imageConfig: {
        aspectRatio: '16:9',
        imageSize: '2K', // Utilizing 2K resolution support for Pro model
      },
    },
  }));

  return getImagePartFromResponse(response, 'Initial image generation');
};

export const generateWideImage = async (prompt: string): Promise<{ base64: string; mimeType: string }> => {
  // 1. Generate a 16:9 image
  const { base64: initialB64, mimeType: initialMimeType } = await generate16x9Image(prompt);
  
  // 2. Extend it to the right to approximate a wider aspect ratio like 21:9
  const extensionPrompt = `Seamlessly extend this image horizontally to the right to create a wider, more panoramic view, targeting a 21:9 aspect ratio. Continue the existing architecture, lighting, and style. The new area must be a plausible and natural continuation of the existing scene. Output only the final extended image. **Negative prompt:** Do not include any text, words, letters, logos, watermarks, or signatures.`;
  
  const imagePart = {
    inlineData: {
      data: initialB64,
      mimeType: initialMimeType,
    },
  };
  const textPart = { text: extensionPrompt };

  const response = await withRetry<GenerateContentResponse>(() => getAiClient().models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: {
      parts: [imagePart, textPart],
    },
    config: {
        imageConfig: {
            imageSize: '2K' // Request 2K output for high quality
        }
    }
  }));

  return getImagePartFromResponse(response, 'Wide image generation');
};

const cropImageEdge = (
  base64Image: string,
  mimeType: string,
  direction: 'left' | 'right',
  cropWidthPercentage = 0.1 // Crop 10% of the width
): Promise<{ base64: string; mimeType: string }> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = `data:${mimeType};base64,${base64Image}`;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return reject(new Error('Could not get canvas context.'));
      }

      const originalWidth = img.width;
      const originalHeight = img.height;
      const cropWidth = Math.floor(originalWidth * cropWidthPercentage);

      canvas.width = cropWidth;
      canvas.height = originalHeight;

      if (direction === 'left') {
        ctx.drawImage(img, 0, 0, cropWidth, originalHeight, 0, 0, cropWidth, originalHeight);
      } else { // 'right'
        ctx.drawImage(img, originalWidth - cropWidth, 0, cropWidth, originalHeight, 0, 0, cropWidth, originalHeight);
      }

      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      const base64Data = dataUrl.split(',')[1];
      resolve({ base64: base64Data, mimeType: 'image/jpeg' });
    };
    img.onerror = (error) => reject(new Error(`Image loading for cropping failed: ${error instanceof Event ? 'Unknown error' : error}`));
  });
};

/**
 * Processes a reference image by placing it inside a transparent 21:9 frame.
 * This provides a strong visual cue to the AI for the desired aspect ratio.
 * @param file The image file to process.
 * @param maxDim The maximum height of the output framed image.
 * @returns A promise that resolves with the base64 data and MIME type of the framed image.
 */
const processAndFrameImageFile = (file: File, maxDim = 1024): Promise<{ base64: string; mimeType: string }> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            if (!event.target?.result) {
                return reject(new Error("FileReader failed to read file."));
            }
            const img = new Image();
            img.src = event.target.result as string;
            img.onload = () => {
                // 1. Resize the original image first, constraining by height
                let { width: originalWidth, height: originalHeight } = img;
                if (originalHeight > maxDim) {
                    originalWidth = Math.round(originalWidth * (maxDim / originalHeight));
                    originalHeight = maxDim;
                }

                // 2. Create the 21:9 canvas based on the resized image's height
                const frameHeight = originalHeight;
                const frameWidth = Math.floor(frameHeight * (21 / 9));

                const canvas = document.createElement('canvas');
                canvas.width = frameWidth;
                canvas.height = frameHeight;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    return reject(new Error('Could not get canvas context.'));
                }
                
                // The canvas is transparent by default.

                // 3. Draw the resized original image in the center of the transparent frame
                const offsetX = (frameWidth - originalWidth) / 2;
                ctx.drawImage(img, 0, 0, img.width, img.height, offsetX, 0, originalWidth, originalHeight);

                // 4. Export as PNG to preserve transparency
                const dataUrl = canvas.toDataURL('image/png');
                const base64Data = dataUrl.split(',')[1];
                resolve({ base64: base64Data, mimeType: 'image/png' });
            };
            img.onerror = (error) => reject(new Error(`Image loading failed: ${error instanceof Event ? 'Unknown error' : error}`));
        };
        reader.onerror = (error) => reject(new Error(`FileReader failed: ${error}`));
    });
};


export const generateAdjacentImage = async (
  baseImage: { base64: string; mimeType: string },
  prompt: string,
  direction: 'left' | 'right',
  referenceImages: File[]
): Promise<{ base64: string; mimeType: string }> => {
  const edgeCrop = await cropImageEdge(baseImage.base64, baseImage.mimeType, direction, 0.1);

  const allParts: Part[] = [];
  
  const generationPrompt = `You are an AI architect tasked with extending a panoramic scene. Your goal is to generate a new 21:9 wide image for the **${direction} side** of a stage.

**INPUTS:**
1.  **Connection Slice (Visual Blueprint):** A vertical slice from the edge of the central 'Main Stage' image. This is your primary architectural reference.
2.  **Style References (Optional):** Additional images for style, mood, and object inspiration. These have been pre-processed to have a 21:9 aspect ratio to guide you.
3.  **Text Prompt:** A description of the content for the new section.

**CRITICAL RULE: The output image MUST be a 21:9 wide-screen, landscape image.**
This is a non-negotiable technical requirement. The final image's width must be significantly greater than its height. The provided 'Style Reference' images have been framed to 21:9 to reinforce this command. Your output must match this shape.

**STEP-BY-STEP GENERATION PROCESS:**

1.  **Analyze the Connection Slice:** This image slice is the "anchor". Your new image must begin by perfectly continuing the architectural lines, perspective, lighting, and materials from this slice. The connection must be invisible.
2.  **Extend the Scene:** Generate a new scene that extends outwards from the connection slice, creating a full 21:9 image.
3.  **Incorporate Style:** Use the Text Prompt ("${prompt}") and analyze the framed 'Style Reference' images to inform the content of the new scene. This includes the color palette, furniture, props, and overall mood.
4.  **Create a Coherent Space:** The new area must feel like a logical and functional continuation of the main stage. Avoid simple mirroring; create a distinct but complementary zone.

**YOUR TASK:**
Based on the provided connection slice, generate a **NEW 21:9 image** that seamlessly extends the scene to the ${direction}.

**Example:**
- If the direction is 'left', you are creating the Side L panel. The provided slice is from the LEFT edge of the Main Stage. Your new 21:9 image should connect to this slice on its right side.
- If the direction is 'right', you are creating the Side R panel. The provided slice is from the RIGHT edge of the Main Stage. Your new 21:9 image should connect to this slice on its left side.

**OUTPUT:**
- A single, brand new, wide-screen image with a 21:9 aspect ratio.
- Do not include the original slice in the final output, just the new scene you generated.
- **CRITICAL NEGATIVE PROMPT:** The final image must NOT contain any text, words, letters, logos, watermarks, signatures, or branding elements. The scene should be purely visual.`;

  allParts.push({ text: generationPrompt });

  allParts.push({ text: `\n\n== Connection Slice from Main Stage (${direction.toUpperCase()} EDGE) ==` });
  allParts.push({
    inlineData: {
      data: edgeCrop.base64,
      mimeType: edgeCrop.mimeType,
    },
  });

  if (referenceImages.length > 0) {
      allParts.push({ text: `\n\n== Style Reference Images for the ${direction.toUpperCase()} Panel (Framed to 21:9) ==` });
      const referenceImageParts = await Promise.all(referenceImages.map(async (file) => {
        const { base64, mimeType } = await processAndFrameImageFile(file);
        return {
          inlineData: {
            mimeType: mimeType,
            data: base64,
          },
        };
      }));
      allParts.push(...referenceImageParts);
  }

  const response = await withRetry<GenerateContentResponse>(() => getAiClient().models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: {
      parts: allParts,
    },
    config: {
        imageConfig: {
            imageSize: '2K'
        }
    }
  }));

  return getImagePartFromResponse(response, `Adjacent image generation for ${direction}`);
};

export const synthesizePanoramaFromParts = async (
  mainImage: { base64: string; mimeType: string },
  sideLImage: { base64: string; mimeType: string },
  sideRImage: { base64: string; mimeType: string },
  designConcept: string,
  globalReferences: File[]
): Promise<{ base64: string; mimeType: string }> => {
    const allParts: Part[] = [];
    const promptText = `You are an AI architect and photo editor specializing in creating ultra-wide, seamless panoramic stage designs. Your task is to merge three individual wide-screen images (Side L, Main Stage, Side R) into a single, cohesive, ultra-wide panoramic image.

**GOAL:** Create a final panoramic image with an approximate aspect ratio of 36:9.

**INPUTS:**
1.  **Main Stage Image:** The central focal point of the panorama.
2.  **Side L Image:** The scene that belongs to the left of the Main Stage.
3.  **Side R Image:** The scene that belongs to the right of the Main Stage.
4.  **Global Reference Images:** These provide the overarching style, mood, and architectural elements for the entire scene.
5.  **Design Concept:** "${designConcept}". This text describes the overall artistic direction.

**CRITICAL INSTRUCTIONS:**
1.  **ARRANGEMENT:** The final image must be composed in this order: [Side L Image] - [Main Stage Image] - [Side R Image].
2.  **SEAMLESS BLENDING:** The transitions between the three sections must be completely invisible. You must blend the edges, ensuring that architectural lines, perspective, lighting, shadows, and textures flow continuously and logically across the entire panorama.
3.  **PRESERVE CORE CONTENT:** Retain the essential features and composition of each individual input image within its respective section of the final panorama. You can adjust the edges for blending, but the core identity of each part should be recognizable.
4.  **FINAL ASPECT RATIO (IMPORTANT):** The final output must be a single, ultra-wide image. The target aspect ratio is approximately 36:9. You may need to slightly crop or extend the vertical space (adding a plausible ceiling and floor) to achieve this final format, but the primary focus is on the horizontal merge. Do not distort the images.
5.  **COHERENT SPACE:** The entire panorama must feel like a single, unified, and believable architectural space.

**TASK:**
Take the three provided images, arrange them in the correct order (L-Main-R), seamlessly blend their seams, and produce a single, final 36:9 panoramic image that also incorporates a plausible ceiling and floor.
**NEGATIVE PROMPT:** The final image must be completely free of any text, words, letters, logos, watermarks, signatures, or branding.`;

    allParts.push({ text: promptText });

    allParts.push({ text: "\n\n== Main Stage Image (Center) ==" });
    allParts.push({ inlineData: { data: mainImage.base64, mimeType: mainImage.mimeType } });

    allParts.push({ text: "\n\n== Side L Image (Left) ==" });
    allParts.push({ inlineData: { data: sideLImage.base64, mimeType: sideLImage.mimeType } });

    allParts.push({ text: "\n\n== Side R Image (Right) ==" });
    allParts.push({ inlineData: { data: sideRImage.base64, mimeType: sideRImage.mimeType } });

    if (globalReferences.length > 0) {
        allParts.push({ text: "\n\n== Global Reference Images (Overall Style) ==" });
        const globalImageParts = await Promise.all(globalReferences.map(file => fileToGenerativePart(file)));
        allParts.push(...globalImageParts);
    }

    const response = await withRetry<GenerateContentResponse>(() => getAiClient().models.generateContent({
        model: 'gemini-3-pro-image-preview',
        contents: { parts: allParts },
        config: {
            imageConfig: {
                imageSize: '2K'
            }
        }
    }));

    return getImagePartFromResponse(response, 'Panorama synthesis');
};

export const editPanorama = async (
  baseImage: { base64: string; mimeType: string },
  prompt: string,
  maskImage?: { base64: string; mimeType: string }
): Promise<{ base64: string; mimeType: string }> => {
  const allParts: Part[] = [];

  let editPrompt: string;

  if (maskImage) {
    // Inpainting prompt
    editPrompt = `You are an AI photo editor specializing in architectural and spatial rearrangement. The user wants to modify the image, focusing on the masked area to achieve their goal.

**USER REQUEST:** "${prompt}"

**INSTRUCTIONS:**
1.  Intelligently interpret the user's request to perform tasks like expanding spaces, removing boundaries, adding architectural elements, or rearranging objects.
2.  The provided mask indicates the primary area of focus for the edit. You have the creative freedom to alter the structure within and around the masked region to fulfill the user's goal.
3.  The final result must be a single, coherent image. Ensure the modified area blends seamlessly with the rest of the scene, maintaining consistent lighting, shadows, perspective, and overall style.
4.  Output only the final, modified image.
**NEGATIVE PROMPT:** Ensure the final output is free of any text, words, letters, logos, watermarks, or signatures.`;
    
    allParts.push({ text: editPrompt });
    allParts.push({ text: "\n\n== BASE IMAGE ==" });
    allParts.push({ inlineData: { data: baseImage.base64, mimeType: baseImage.mimeType } });
    allParts.push({ text: "\n\n== MASK (AREA TO EDIT) ==" });
    allParts.push({ inlineData: { data: maskImage.base64, mimeType: maskImage.mimeType } });

  } else {
    // Full image edit prompt
    editPrompt = `You are an AI photo editor specializing in architectural and spatial rearrangement. Your task is to apply a significant modification to the entire panoramic image based on the user's request.

**USER REQUEST:** "${prompt}"

**INSTRUCTIONS:**
1.  Intelligently interpret the user's request to perform tasks like expanding spaces, removing boundaries, reconfiguring the layout, or changing major elements.
2.  Apply the requested change globally across the entire image. You have creative freedom to alter the composition and structure to best achieve the user's goal.
3.  The final image must be architecturally coherent and stylistically consistent. Maintain believable lighting, shadows, and perspective throughout the scene.
4.  Output only the final, modified image.
**NEGATIVE PROMPT:** Ensure the final output is free of any text, words, letters, logos, watermarks, or signatures.`;
    
    allParts.push({ text: editPrompt });
    allParts.push({ inlineData: { data: baseImage.base64, mimeType: baseImage.mimeType } });
  }

  const response = await withRetry<GenerateContentResponse>(() => getAiClient().models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: { parts: allParts },
    config: {
        imageConfig: {
            imageSize: '2K'
        }
    }
  }));

  return getImagePartFromResponse(response, 'Panorama editing');
};
