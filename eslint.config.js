import pobConfig, { applyTs } from "@pob/eslint-config";
import pobTypescriptReactConfig from "@pob/eslint-config-typescript-react";

const pobConfigs = pobConfig.configs;
const pobTypescriptReactConfigs = pobTypescriptReactConfig.configs;

export default [
  ...pobConfigs.node,
  ...pobConfigs.monorepo,
  ...["@todo-example/vite/src/", "packages/react-liwi/src/"].flatMap((dir) =>
    applyTs({
      mode: "directory",
      files: [dir],
      configs: [
        ...pobTypescriptReactConfigs.base,
        ...pobTypescriptReactConfigs["react-native-web"],
      ],
    }),
  ),
];
