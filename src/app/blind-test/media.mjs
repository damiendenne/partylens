const video = { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 270 }, frameRate: { ideal: 20 } };

// Keep an available device usable when its companion is missing or busy.
// After a refusal, only reuse a device with an existing grant.
export async function roomMedia(browser, active = () => true) {
  const capture = options => browser.mediaDevices.getUserMedia(options);
  try {
    return await capture({ audio: true, video });
  } catch (error) {
    for (const [name, options] of [['camera', { video }], ['microphone', { audio: true }]]) {
      if (!active()) break;
      try {
        if (error.name === 'NotAllowedError') {
          const permission = await browser.permissions?.query({ name });
          if (!active() || permission?.state !== 'granted') continue;
        }
        return await capture(options);
      } catch {
        // The other device may still be available.
      }
    }
    throw error;
  }
}
