import type { API } from 'homebridge' with { "resolution-mode": "import" };
const packageJSON = require('../package.json');

const HOMEBRIDGE_PLATFORM_NAME = "presence-switch";

export default function (homebridge: API) {
  const bufferModule = require("node:buffer");
  if (!bufferModule.SlowBuffer) {
    bufferModule.SlowBuffer = bufferModule.Buffer;
  }

  const { PresenceAccessory } = require("./accessories");
  PresenceAccessory.register(homebridge, packageJSON, HOMEBRIDGE_PLATFORM_NAME);
};
