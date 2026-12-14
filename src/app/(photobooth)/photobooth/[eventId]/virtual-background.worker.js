import { FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision";

let segmenter = null;
let isProcessing = false;

self.onmessage = async (event) => {
  const { type, bitmap, timestamp, motionScore } = event.data || {};

  if (type === "init") {
    try {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm"
      );
      segmenter = await ImageSegmenter.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite",
        },
        runningMode: "VIDEO",
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
      self.postMessage({ type: "ready" });
    } catch (error) {
      self.postMessage({ type: "error", message: error?.message || "Le modèle de détourage n’a pas pu démarrer." });
    }
    return;
  }

  if (type !== "frame" || !segmenter || !bitmap || isProcessing) {
    bitmap?.close?.();
    return;
  }

  isProcessing = true;
  try {
    const result = segmenter.segmentForVideo(bitmap, timestamp);
    const mask = result.confidenceMasks?.[0];
    if (mask) {
      const values = mask.getAsFloat32Array().slice();
      self.postMessage({
        type: "mask",
        width: mask.width,
        height: mask.height,
        motionScore,
        values: values.buffer,
      }, [values.buffer]);
      mask.close();
    }
  } catch (error) {
    self.postMessage({ type: "error", message: error?.message || "Le détourage a échoué." });
  } finally {
    bitmap.close?.();
    isProcessing = false;
  }
};
