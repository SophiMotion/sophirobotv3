// SophiMotion ESP32-S3 | Arduino-ESP32, USB CDC On Boot: Enabled
// Input monitor only. Motor outputs are not enabled.
#include <Arduino.h>
// SophiMotion ESP32-S3-WROOM-1-N8 | USB CDC GPIO19/20 reserved
// esp32 / P03-R : simulated outputs, physical inputs only.
// L a : GPIO4
// L b : GPIO5
// L upper : GPIO8
// L lower : GPIO9
// L arm: dm / can0 / 1000000 bit/s
constexpr uint8_t armL[7] = {1, 2, 3, 4, 5, 6, 7};
constexpr int liftL = 11; // CANopen can2
volatile uint32_t ticksL = 0;
void ARDUINO_ISR_ATTR edgeL() { ticksL += digitalRead(5) ? 1 : -1; }
// L limits: 24V NPN via isolated input / NC / trip HIGH
// R a : GPIO6
// R b : GPIO7
// R upper : GPIO10
// R lower : GPIO11
// R arm: dm / can1 / 1000000 bit/s
constexpr uint8_t armR[7] = {1, 2, 3, 4, 5, 6, 7};
constexpr int liftR = 12; // CANopen can3
volatile uint32_t ticksR = 0;
void ARDUINO_ISR_ATTR edgeR() { ticksR += digitalRead(7) ? 1 : -1; }
// R limits: 24V NPN via isolated input / NC / trip HIGH
// Node + target (urad for joints, um for grip/CAN lift, 200 steps/mm for STEP).
struct P03Target { const char *port; int node; int32_t value; };
P03Target jointTargets[2][7], liftTargets[2];
void routeIO(const int32_t *q) {
  for (int j=0; j<7; ++j) jointTargets[0][j] = {"can0", armL[j], q[1+j]};
  liftTargets[0] = {"can2", liftL, q[0]};
  for (int j=0; j<7; ++j) jointTargets[1][j] = {"can1", armR[j], q[10+j]};
  liftTargets[1] = {"can3", liftR, q[9]};
}
bool inputsReady() {
  return digitalRead(8) == LOW &&
         digitalRead(9) == LOW &&
         digitalRead(10) == LOW &&
         digitalRead(11) == LOW;
}
String p03Inputs() {
  char msg[96];
  snprintf(msg, sizeof(msg), "%ld,%ld,%ld,%ld,%ld,%ld",
    (long)(int32_t)ticksL,
    (long)(digitalRead(8) == HIGH),
    (long)(digitalRead(9) == HIGH),
    (long)(int32_t)ticksR,
    (long)(digitalRead(10) == HIGH),
    (long)(digitalRead(11) == HIGH));
  return String(msg);
}
void setupIO() {
  pinMode(4, INPUT);
  pinMode(5, INPUT);
  attachInterrupt(digitalPinToInterrupt(4), edgeL, RISING);
  pinMode(8, INPUT_PULLUP);
  pinMode(9, INPUT_PULLUP);
  pinMode(6, INPUT);
  pinMode(7, INPUT);
  attachInterrupt(digitalPinToInterrupt(6), edgeR, RISING);
  pinMode(10, INPUT_PULLUP);
  pinMode(11, INPUT_PULLUP);
}
void setup() { Serial.begin(115200); setupIO(); }
// L ticks,upper,lower,R ticks,upper,lower (1 = tripped)
void loop() { Serial.println(p03Inputs()); delay(20); }
