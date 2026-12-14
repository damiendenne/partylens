import { FilesetResolver, FaceLandmarker } from "@mediapipe/tasks-vision";

let faceLandmarker = null;
let isProcessing = false;

self.onmessage = async (event) => {
  const { type, bitmap, timestamp } = event.data || {};

  if (type === "init") {
    try {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm"
      );
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        },
        runningMode: "VIDEO",
        numFaces: 4,
        minFaceDetectionConfidence: 0.45,
        minFacePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
        outputFaceBlendshapes: false,
      });
      self.postMessage({ type: "ready" });
    } catch (error) {
      self.postMessage({ type: "error", message: error?.message || "Le suivi du visage n’a pas pu démarrer." });
    }
    return;
  }

  if (type !== "frame" || !faceLandmarker || !bitmap || isProcessing) {
    bitmap?.close?.();
    return;
  }

  isProcessing = true;
  try {
    const result = faceLandmarker.detectForVideo(bitmap, timestamp);
    const faces = (result.faceLandmarks || []).map((landmarks) => landmarks.map(({ x, y, z }) => [x, y, z || 0]));
    self.postMessage({ type: "faces", faces });
  } catch (error) {
    self.postMessage({ type: "error", message: error?.message || "Le suivi du visage a échoué." });
  } finally {
    bitmap.close?.();
    isProcessing = false;
  }
};
