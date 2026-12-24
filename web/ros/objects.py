"""Replay task objects as RViz markers at each recorded JointState stamp."""
import json
from math import sin, cos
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
            frames[(stamp['sec'], stamp['nanosec'])] = frame
    rclpy.init()
    node = rclpy.create_node('p03_objects', namespace='/sophi/replay')
    pub = node.create_publisher(MarkerArray, 'objects', 10)

    def draw(msg):
        stamp = msg.header.stamp
        frame = frames.get((stamp.sec, stamp.nanosec))
        if not frame:
            return
        markers = MarkerArray()
        pose = frame['objects']
        moving = []
        if scene.get('printer'):
            tool = frame['task']
            pose = pose + tool['extra']
            k = scene['printer']['scale'] / 1000
            z0 = scene['printer']['z0'] / 1000
            door, lid = tool['door'], tool['lid']
            def add(p, size, q, kind):
                moving.append(dict(pos=[k*p[0], k*p[1], z0+k*p[2]], size=[k*x for x in size],
                                   quat=q, kind=kind))
            q_door = [cos(door/2), 0, 0, -sin(door/2)]
            q_lid = [cos(lid/2), 0, sin(lid/2), 0]
            add([490-132*sin(door), 555-132*cos(door), 904], [6, 264, 374], q_door, 'guard')
            add([490-42*cos(door)-230*sin(door), 555+42*sin(door)-230*cos(door), 937],
                [22, 22, 74], q_door, 'handle')
            add([540-99*cos(lid), -558, 844+99*sin(lid)], [198, 326, 6], q_lid, 'guard')
            add([540-217*cos(lid), -493, 844+217*sin(lid)], [36, 83, 12], q_lid, 'handle')
        for i, j in enumerate(range(0, len(pose), 7)):
            size = scene['size']
            q = pose[j+3:j+7]
            if scene.get('printer'):
                size = [k*v for v in ([130, 130, 57] if i%2 else [186, 186, 4])]
                w, x, y, z = q
                if i%2:
                    # MuJoCo reel axis is local Y. RViz cylinders use local Z.
                    q = [n/(2**.5) for n in [w-x, x+w, y+z, z-y]]
                else:
                    axis = [1-2*(y*y+z*z), 2*(x*y+w*z), 2*(x*z-w*y)]
                    moving.append(dict(pos=[pose[j+n]-108*k*v for n,v in enumerate(axis)],
                                       size=[30*k,75*k,6*k], quat=q, kind='edge'))
                    if i == 0:
                        up = [2*(x*z+w*y), 2*(y*z-w*x), 1-2*(x*x+y*y)]
                        moving.append(dict(pos=[pose[j+n]+30*k*v for n,v in enumerate(up)],
                                           size=[62*k,62*k,56*k], quat=q, kind='print', color=0xff7928))
            moving.append(dict(pos=pose[j:j+3], quat=q, size=size, kind='part'+str(i)))
        for item in scene['fixed'] + moving:
            m = Marker()
            m.header.frame_id = 'base_link'
            m.header.stamp = stamp
            m.ns, m.id, m.type = 'p03', len(markers.markers), Marker.CUBE
            m.pose.position.x, m.pose.position.y, m.pose.position.z = map(float, item['pos'])
            q = m.pose.orientation
            a = item.get('yaw', 0) / 2
            q.w, q.x, q.y, q.z = map(float, item.get('quat', [cos(a), 0, 0, sin(a)]))
            m.scale.x, m.scale.y, m.scale.z = map(float, item['size'])
            if item['kind'].startswith('part') and (scene.get('roundObject') or (scene.get('printer') and item['kind'] in ('part1', 'part3'))):
                m.type = Marker.CYLINDER
                m.scale.x = m.scale.y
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
