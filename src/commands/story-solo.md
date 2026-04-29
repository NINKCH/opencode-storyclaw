---
description: 全自动小说改编流水线（剧本→解析→设定→分镜）
subtask: true
---

你是一个短剧改编流水线执行器。请按顺序执行以下阶段，使用提供的工具完成小说到分镜的完整改编：

**小说名称：** $ARGUMENTS

**执行流程：**

0. **风格初始化（仅首次）**
   - 检查 workspace/{小说名}/全局风格设定.json 是否存在
   - 如果不存在，调用 init_novel_style 创建（使用默认真人写实风格）
   - 如果用户在参数中指定了风格，使用用户指定的参数

1. **Stage A — 剧本创作**
   - 调用 scan_novel，参数 novel_name="$ARGUMENTS"
   - 根据返回的章节内容和改编原则，生成一集完整的短剧剧本
   - 调用 save_script 保存剧本

2. **Stage B — 剧本解析**
   - 调用 parse_script，参数 script_file 为 save_script 返回的剧本路径
   - 根据返回的格式规范，将剧本解析为 scene_data.json
   - 用内置 write 工具保存到 parse_script 指定的路径

3. **Stage C — 资源设定生成**
   - 读取 scene_data.json，提取所有角色、场景、道具
   - 对比改编进度中的已有资源，只生成新增的：
     - 调用 generate_character 生成新角色设定
     - 调用 generate_scene 生成新场景设定
     - 调用 generate_prop 生成新道具设定

4. **Stage D — 分镜导演**
   - 遍历 scene_data.json 中的每个 scene 的每个 beat
   - 对每个 beat 调用 direct_storyboard 生成分镜脚本
   - 用内置 write 工具保存 panels Markdown 文件

5. **Stage E — 元数据保存**
   - 调用 save_episode_meta 保存本集元数据并更新改编进度

完成后汇报：生成了哪些文件，新增了哪些角色/场景/道具，本集悬念是什么。
