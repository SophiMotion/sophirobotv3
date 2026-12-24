"""Replay one isolated P03 recording. This launch file does not start any drivers."""
from pathlib import Path
import sys

from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument, ExecuteProcess, TimerAction
from launch.conditions import IfCondition
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node
from launch_ros.parameter_descriptions import ParameterValue


def generate_launch_description():
    root = Path(__file__).resolve().parents[1]
    urdf = (root / 'description/robot.urdf').read_text(encoding='utf-8')
    clock = {'use_sim_time': True}
    frame_topics = [('/tf', '/sophi/education/replay/tf'), ('/tf_static', '/sophi/education/replay/tf_static')]
    actions = [
        DeclareLaunchArgument('rviz', default_value='true'),
        Node(package='robot_state_publisher', executable='robot_state_publisher',
             namespace='sophi/education/replay', output='screen', remappings=frame_topics,
             parameters=[clock, {'robot_description': ParameterValue(urdf, value_type=str), 'publish_frequency': 100.0,
                                 'ignore_timestamp': True}]),
        Node(package='rviz2', executable='rviz2', name='p03_rviz',
             parameters=[clock], remappings=frame_topics,
             arguments=['-d', str(root / 'config/p03.rviz')],
             condition=IfCondition(LaunchConfiguration('rviz'))),
    ]
    if (root / 'data/scene.jsonl').is_file():
        actions.append(ExecuteProcess(cmd=[sys.executable, str(root / 'config/objects.py')], output='screen'))
    # Allow discovery before the first frame of the short episode.
    actions.append(TimerAction(period=3.0, actions=[
        ExecuteProcess(cmd=['ros2', 'bag', 'play', str(root / 'data/bag'), '--clock', '100'], output='screen')
    ]))
    return LaunchDescription(actions)
