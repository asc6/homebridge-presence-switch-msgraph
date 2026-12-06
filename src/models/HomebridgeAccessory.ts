import type { Service } from "homebridge" with { "resolution-mode": "import" };

export interface HomebridgeAccessory {
  getServices: () => Service[];
}