// Electrical figures are per device. Never add motor phase currents to a DC source budget.
export const phase={4310:[3.7,7.2],4340:[3,8],'8009P':[18.6,40],10010:[18.4,80.2]}
export const hostModels={
 unoq:'ABX00162 · 2 GB',ventunoq:'ABX00181',pi5:'Model B · 8 GB',
 nano:'4 GB 开发套件 · B01',xavier:'开发套件 · P3509',
 orinNano:'Super 开发套件 · 8 GB',orinNX:'16 GB 模组 + P3768 参考载板',agx:'AGX Orin 开发套件'
}
export const devices={
 esp32:['ESP32-S3-WROOM-1-N8','5 V DC 板输入','1 A 预留','原型预算，模组通过板载稳压器供电，未制板验证。','esp32'],
 rs:['reBot Arm B601-RS','48 V DC','配套电源 12.5 A','Seeed 100054289 适配器额定输出，手臂实际输入电流需实测。','rs'],
 can:['SV660CS2R8I','单相 AC 200–240 V','4.6 A 输入','400 W 参考配置，三相输出 2.8 A。核对铭牌和独立控制电源。','SV660C'],
 step:['SV660PS2R8I','单相 AC 200–240 V','4.6 A 输入','400 W 参考配置，三相输出 2.8 A。核对铭牌和独立控制电源。','SV660P'],
 ms1:['MS1H1-40B30CB-A331Z','驱动器三相输出','2.8 A 额定','400 W · 1.27 N·m · 3000 rpm。抱闸和垂直防坠另核。','servo'],
 ab:['E6B2-CWZ1X 1000 P/R 2M','5 V ±5%','≤ 160 mA','增量式线驱动输出，接差分接收器。单独核对上电浪涌。','encoder'],
 npn:['E2B-M12KS04-WP','10–30 V DC · 选 24 V','≤ 10 mA / 只','传感器自耗，不含隔离输入负载。4 mm 电感式，需金属靶。','npn'],
 dry:['D2F-01L-AQ','无源触点','5 V / 1 mA 最小负载','示例触点回路 5 V / 5 mA。仅接 COM 和 NC 或 NO。','limit'],
 HWT905:['HWT905-RS485','5–36 V DC','9 mA 表列','选 12 V。仅对应 v23-0616 的 RS485 版，按铭牌确认版本。','imu'],
 Odin1:['Odin1 · O1','12 V DC','约 0.92 A / 峰值 2 A','按额定 11 W、峰值 24 W 折算。由独立 DC 输入供电。','head'],
 wrist:['D405','USB 5 V','约 310 mA / 台','由深度 + IR 推流 1.55 W 折算，不代表启动或端口峰值。','wrist'],
 pcan:['PCAN-USB FD · IPEH-004022','USB 5 V','≤ 170 mA / 只','每个逻辑通道对应一只，使用经典 CAN。','pcan']
}
export const driveId=r=>r.lift==='off'?'off':r.servo==='ms1'?r.lift:r.lift==='step'?'genericStep':'generic'
export const drivePatch=id=>id==='off'?{lift:'off'}:id==='generic'||id==='genericStep'
 ?{servo:'generic',lift:id==='generic'?'can':'step'}:{servo:'ms1',lift:id}
export const switchId=r=>r.limit==='off'?'off':(r.sensor==='npn'?'npn':'dry')+'-'+r.limit
export const switchPatch=id=>id==='off'?{limit:'off'}:{sensor:id.split('-')[0],limit:id.split('-')[1]}
