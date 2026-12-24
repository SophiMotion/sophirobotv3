"""Offline interpolation and optional ROS 2 JointState target preview. No actuator I/O."""
import argparse
import json
import math
from pathlib import Path
import time


def predict(model, t):
    rows = model["weights"]
    x = min(max(t / model["duration"], 0), 1) * (len(rows) - 1)
    i = min(int(x), len(rows) - 2)
    return [a + (b - a) * (x - i) for a, b in zip(rows[i], rows[i + 1])]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    model = json.loads((folder / "policy.json").read_text(encoding="utf-8"))
    meta = json.loads((folder.parent / "data/manifest.json").read_text(encoding="utf-8"))
    if (model["format"] != "sophi-phase-bc-v1" or model["scope"] != meta["scope"]
            or model["joints"] != [j["name"] for j in meta["joints"]]
            or len(model["weights"]) < 2 or not 0 < model["duration"] <= 180.01):
        raise ValueError("Incompatible policy or robot")
    for row in model["weights"]:
        if len(row) != 18 or any(not math.isfinite(x) or not j["range"][0] <= x <= j["range"][1]
                                for x, j in zip(row, meta["joints"])):
            raise ValueError("Invalid joint target")
    print(meta["policy_topic"], predict(model, model["duration"] / 2))
    if args.check:
        return
    import rclpy
    from sensor_msgs.msg import JointState
    rclpy.init()
    node = rclpy.create_node("sophi_policy_preview")
    try:
        publisher = node.create_publisher(JointState, meta["policy_topic"], 10)
        time.sleep(0.5)
        start = time.monotonic()
        while rclpy.ok():
            t = time.monotonic() - start
            msg = JointState()
            msg.name = model["joints"]
            msg.header.stamp = node.get_clock().now().to_msg()
            msg.position = predict(model, t)
            publisher.publish(msg)
            if t >= model["duration"]:
                break
            time.sleep(0.02)
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == "__main__":
    main()
