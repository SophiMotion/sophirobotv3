// P03-B dry run. Input monitoring only. No motor commands.
#include <Arduino_RouterBridge.h>
#include "trajectory.h"
#if __has_include("io_config.h")
#include "io_config.h"
#else
void setupIO() {}
void routeIO(const int32_t*) {}
bool inputsReady() { return true; }
#endif

static uint32_t elapsedMs = 0, lastMs = 0;
static bool playing = false;
static int32_t targets[18]; // micrometres for linear axes, microradians for revolute axes

static void updateTargets() {
  for (int side = 0; side < 2; ++side) {
    const Key *keys = tracks[side];
    int j = 1;
    while (j < keyCount - 1 && elapsedMs > keys[j].ms) ++j;
    const Key &a = keys[j - 1], &b = keys[j];
    const float u = float(elapsedMs - a.ms) / float(b.ms - a.ms);
    const float f = u * u * (3 - 2 * u);
    for (int k = 0; k < 9; ++k) {
      targets[side*9+k] = int32_t(a.q[k] + f * (b.q[k] - a.q[k]));
    }
  }
  routeIO(targets);
}

static void advanceClock() {
  const uint32_t now = millis();
  if (playing && !inputsReady()) playing = false;
  if (playing) {
    const uint32_t dt = now - lastMs;
    if (dt >= durationMs - elapsedMs) {
      elapsedMs = durationMs;
      playing = false;
    } else elapsedMs += dt;
    updateTargets();
  }
  lastMs = now;
}

// Bridge.provide_safe dispatches on the sketch loop, serializing time and commands.
String p03(int action) {
  advanceClock();
  if (action == 1) {
    if (elapsedMs == durationMs) elapsedMs = 0;
    playing = inputsReady();
  } else if (action == 2) {
    playing = false;
  } else if (action == 3) {
    playing = false;
    elapsedMs = 0;
  }
  updateTargets();
  char frame[240];
  int len = snprintf(frame, sizeof(frame), "%s,%lu,%d", programId, (unsigned long)elapsedMs, int(playing));
  for (int32_t v : targets) {
    len += snprintf(frame + len, sizeof(frame) - len, ",%ld", (long)v);
  }
  return String(frame);
}

void setup() {
  updateTargets();
  Bridge.begin();
  Bridge.provide_safe("p03", p03);
  setupIO();
}

void loop() {
  advanceClock();
  delay(2);
}
