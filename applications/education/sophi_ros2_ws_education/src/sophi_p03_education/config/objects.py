"""Replay task objects as RViz markers at each recorded JointState stamp."""
import json
from pathlib import Path

import rclpy
from rclpy.qos import qos_profile_sensor_data
from sensor_msgs.msg import JointState
from visualization_msgs.msg import Marker, MarkerArray


def main():
    data = Path(__file__).resolve().parents[1] / 'data'
    scene = json.loads((data / 'fixtures.json').read_text())
    frames = {}
    with (data / 'scene.jsonl').open() as stream:
        for line in stream:
            frame = json.loads(line)
            stamp = frame['stamp']
            frames[(stamp['sec'], stamp['nanosec'])] = frame['objects']
    rclpy.init()
    node = rclpy.create_node('p03_objects', namespace='/sophi/education/replay')
    pub = node.create_publisher(MarkerArray, 'objects', 10)

    def draw(msg):
        stamp = msg.header.stamp
        pose = frames.get((stamp.sec, stamp.nanosec))
        if not pose:
            return
        markers = MarkerArray()
        for item in scene['fixed'] + [
                dict(pos=pose[j:j+3], quat=pose[j+3:j+7], size=scene['size'], kind='part'+str(i))
                for i, j in enumerate((0, 7))]:
            m = Marker()
            m.header.frame_id = 'base_link'
            m.header.stamp = stamp
            m.ns, m.id, m.type = 'p03', len(markers.markers), Marker.CUBE
            m.pose.position.x, m.pose.position.y, m.pose.position.z = map(float, item['pos'])
            q = m.pose.orientation
            q.w, q.x, q.y, q.z = map(float, item.get('quat', [1, 0, 0, 0]))
            m.scale.x, m.scale.y, m.scale.z = map(float, item['size'])
            colors = {'bin0': (.3, .54, .9), 'bin1': (.95, .65, .3),
                      'part0': (.04, .15, .94), 'part1': (1., .28, .03), 'obstacle': (1., .1, .1)}
            m.color.r, m.color.g, m.color.b = colors.get(item['kind'], (.65, .72, .8))
            color = item.get('color')
            if item['kind'].startswith('part') and scene.get('hues'):
                color = scene['hues'][int(item['kind'][-1])]
            if color is not None:
                m.color.r, m.color.g, m.color.b = [((color >> s) & 255) / 255. for s in (16, 8, 0)]
            m.color.a = .14 if item['kind'] == 'guard' else 1.
            markers.markers.append(m)
        pub.publish(markers)

    node.create_subscription(JointState, 'joint_states', draw, qos_profile_sensor_data)
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        if rclpy.ok():
            rclpy.shutdown()


if __name__ == '__main__':
    main()
