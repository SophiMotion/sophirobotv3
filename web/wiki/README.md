# SophiRobot 研发 Wiki

[网页目录](https://sophimotion.github.io/sophirobotv3/#wiki) · [目录清单](https://sophimotion.github.io/sophirobotv3/wiki/manifest.json) · [检索片段](https://sophimotion.github.io/sophirobotv3/wiki/rag.jsonl)

## 分周归档

[weeks](./weeks) 中每个 JSON 文件是一张独立的主题页，页面地址由两位周号决定，例如 [Week 12](https://sophimotion.github.io/sophirobotv3/#wiki/12)。目录沿用 [Fab Academy 2026 柴火实验室学生周记](https://fabacademy.org/2026/labs/chaihuo/students/ning-zhang/)的次序，补入第 13 周期中评审。其余年份按技术主题映射。例如 [Puebla 2025 第 15 周](https://fabacademy.org/2025/labs/puebla/students/josecarlos-matanzo/assignments/week15.html)归入系统集成，即本站第 16 周。

资料来自 [Fab Academy](https://fabacademy.org/) 和 [MIT CBA 课程目录](https://cba.mit.edu/classes/index.html)，选取了 [MAS.863](https://fab.cba.mit.edu/classes/863.24/) 和 [MAS.865](https://fab.cba.mit.edu/classes/865.24/) 中与本项目有关的作业和讲义。每条来源保存署名、原课或实验室、年份、原标题、原周次、链接、核对日期和独立撰写的中文摘要。非周作业的原周次为空。原作页面、图片、代码和设计文件未收入语料包。

## 如何维护

1. 在对应周文件的 `sources` 数组内新增记录。使用唯一且稳定的 `id`、学生作业或课程资料的直接链接。阅读内容后再填写 `note` 和 `checked`。不同年份的资料保留原周次。
2. 用 `project` 写本机型的练习步骤、交付物和验收条件。用 `nodes` 关联工作流模板的节点编号。工作流编辑器从周文件生成反向链接。
3. 在 `web` 目录执行 `npm run test:wiki` 和 `npm run build:pages`。检查 `dist/wiki` 中的分周文件、清单及 JSONL。页面内「导出知识库」也可离线生成 ZIP 或单周 JSONL。
4. 增加新周时，同步更新 `src/wiki/pages.js` 和周数测试。用户个人草稿保存在浏览器内，不会混入公共资料。

## 检索接入

`rag.jsonl` 为 UTF-8，每行对应一条完整语义记录。建议以 `id` 做增量写入主键，向量化 `text`，保留其余字段用于筛选、溯源及引用。内容更新后重新计算变更记录的向量，并对照清单移除已经下架的条目。

| 字段 | 含义 |
| --- | --- |
| `kind` | `source_note` 是来源摘要，`project_exercise` 是项目练习。练习状态为 `proposed`，不可作为实测结论 |
| `page_id`、`week`、`topic`、`page_url` | 同周聚合、课程主题和阅读入口 |
| `tracks`、`workflow_ids`、`keywords` | 按机械、嵌入式、算法、具体节点和技术主题过滤 |
| `source_type`、`source_id`、`source_url` | 区分 `student` 作业与 `course` 讲义。来源摘要链接指向原文，练习链接指向本项目代码 |
| `author`、`collection`、`course`、`year`、`original_week`、`checked_at` | 来源记录的署名、归属、原始课次和链接核对日期 |
| `related_sources`、`workbench_url` | 从练习回查来源 ID 和工作台场景 |

此版本提供数据和关键词检索。向量模型、向量数据库及问答服务尚未接入。
