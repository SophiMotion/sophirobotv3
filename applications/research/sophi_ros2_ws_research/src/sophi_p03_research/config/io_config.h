#pragma once
// ventunoq / P03-R : simulated outputs, physical inputs only.
// L a : D2 / PB0
// L b : D3 / PB1
// L upper : D8 / PB4
// L lower : D9 / PB7
// L arm: rs / can0 / 1000000 bit/s
constexpr uint8_t armL[7] = {1, 2, 3, 4, 5, 6, 7};
constexpr int liftL = 11; // CANopen can0
volatile uint32_t ticksL = 0;
void edgeL() { ticksL += digitalRead(D3) ? 1 : -1; }
// R a : D6 / PB2
// R b : D7 / PB3
// R upper : D10 / PB12
// R lower : D11 / PB15
// R arm: rs / can1 / 1000000 bit/s
constexpr uint8_t armR[7] = {1, 2, 3, 4, 5, 6, 7};
constexpr int liftR = 12; // CANopen can1
volatile uint32_t ticksR = 0;
void edgeR() { ticksR += digitalRead(D7) ? 1 : -1; }
// Node + target (urad for joints, um for grip/CAN lift, 200 steps/mm for STEP).
struct P03Target { const char *port; int node; int32_t value; };
P03Target jointTargets[2][7], liftTargets[2];
void routeIO(const int32_t *q) {
  for (int j=0; j<7; ++j) jointTargets[0][j] = {"can0", armL[j], q[1+j]};
  liftTargets[0] = {"can0", liftL, q[0]};
  for (int j=0; j<7; ++j) jointTargets[1][j] = {"can1", armR[j], q[10+j]};
  liftTargets[1] = {"can1", liftR, q[9]};
}
bool inputsReady() {
  return digitalRead(D8) == LOW &&
         digitalRead(D9) == LOW &&
         digitalRead(D10) == LOW &&
         digitalRead(D11) == LOW;
}
String p03Inputs() {
  char msg[96];
  snprintf(msg, sizeof(msg), "%ld,%ld,%ld,%ld,%ld,%ld",
    (long)(int32_t)ticksL,
    (long)(digitalRead(D8) == HIGH),
    (long)(digitalRead(D9) == HIGH),
    (long)(int32_t)ticksR,
    (long)(digitalRead(D10) == HIGH),
    (long)(digitalRead(D11) == HIGH));
  return String(msg);
}
void setupIO() {
  pinMode(D2, INPUT);
  pinMode(D3, INPUT);
  attachInterrupt(digitalPinToInterrupt(D2), edgeL, RISING);
  pinMode(D8, INPUT_PULLUP);
  pinMode(D9, INPUT_PULLUP);
  pinMode(D6, INPUT);
  pinMode(D7, INPUT);
  attachInterrupt(digitalPinToInterrupt(D6), edgeR, RISING);
  pinMode(D10, INPUT_PULLUP);
  pinMode(D11, INPUT_PULLUP);
  Bridge.provide_safe("p03_io", p03Inputs);
}
