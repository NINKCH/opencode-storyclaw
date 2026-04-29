import path from "node:path";

export const WORK_DIR = process.cwd();

export const PATHS = {
  workspace: path.join(WORK_DIR, "workspace"),
};

export const novelPaths = {
  workspaceDir: (novelName: string) =>
    path.join(PATHS.workspace, novelName),

  episodeDir: (novelName: string, episodeNum: number) =>
    path.join(PATHS.workspace, novelName, `ep${String(episodeNum).padStart(2, "0")}`),

  progress: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "改编进度.json"),

  globalStyle: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "全局风格设定.json"),

  script: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      `${novelName}_第${episodeNum}集.md`,
    ),

  sceneData: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      "scene_data.json",
    ),

  episodeMeta: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      "episode_meta.json",
    ),

  charactersDir: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "characters"),

  scenesDir: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "scenes"),

  propsDir: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "props"),

  characterFile: (novelName: string, id: string, name: string) =>
    path.join(PATHS.workspace, novelName, "characters", `${id}-${name}.md`),

  sceneFile: (novelName: string, id: string, name: string) =>
    path.join(PATHS.workspace, novelName, "scenes", `${id}-${name}.md`),

  propFile: (novelName: string, id: string, name: string) =>
    path.join(PATHS.workspace, novelName, "props", `${id}-${name}.md`),

  panelsDir: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      "panels",
    ),

  panelFile: (novelName: string, episodeNum: number, sceneId: string, beatNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      "panels",
      `panels_${sceneId}_beat${String(beatNum).padStart(2, "0")}.md`,
    ),
};
