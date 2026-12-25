import { HandLandmarker } from '@mediapipe/tasks-vision'
import loader from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url'
import binary from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url'
import { trackHand } from './tracking'

let tracker: HandLandmarker

self.onmessage = async ({ data }) => {
  try {
    if (data.model) {
      tracker = await HandLandmarker.createFromOptions({
        wasmLoaderPath: new URL(loader, location.href).href,
        wasmBinaryPath: new URL(binary, location.href).href,
      }, {
        baseOptions: { modelAssetPath: data.model },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minTrackingConfidence: 0.5,
      })
      self.postMessage({ ready: true })
    } else {
      const result = tracker.detectForVideo(data.bitmap, data.time)
      const hands = result.landmarks.map((points, i) => trackHand(points, result.worldLandmarks[i], result.handedness[i][0].categoryName))
      self.postMessage({ hands, time: data.time })
    }
  } catch (error) {
    self.postMessage({ error: String(error), time: data.time })
  } finally {
    data.bitmap?.close()
  }
}
