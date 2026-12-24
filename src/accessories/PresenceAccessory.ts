import type {
  AccessoryConfig,
  API,
  Characteristic,
  Service,
} from "homebridge" with { "resolution-mode": "import" };
import {
  PresenceConfig,
  Logger,
  Availability,
  StatusColors,
  RGB,
} from "../models";
import persist from "node-persist";
import { Auth, splitHours } from "../helpers";
import { MsGraphService, BusyLightService } from "../services";

const MSGRAPH_URL = `https://graph.microsoft.com`;
const MSGRAPH_PRESENCE_PATH = `v1.0/me/presence`;

export class PresenceAccessory {
  private static api: API;
  private static service: typeof Service;
  private static characteristic: typeof Characteristic;
  private static version: string;

  private accessoryService!: Service;
  private storage: typeof persist = persist;
  private auth?: Auth;

  private resetSwitch!: Service;

  private switchOff!: Service;
  private switchAway!: Service;
  private switchBusy!: Service;
  private switchAvailable!: Service;
  private switchDnD!: Service;

  private activitySwitches: { [name: string]: Service } = {};

  private timeoutIdx?: NodeJS.Timeout;

  private readonly defaultColors: StatusColors = {
    available: {
      red: 0,
      green: 144,
      blue: 0,
    },
    away: {
      red: 255,
      green: 191,
      blue: 0,
    },
    busy: {
      red: 179,
      green: 0,
      blue: 0,
    },
    donotdisturb: {
      red: 149,
      green: 0,
      blue: 0,
    },
  };

  private config: PresenceConfig = {
    name: "",
    accessory: "",
    appId: "",
    tenantId: "",
    monitorMode: "restart",
    interval: 1, // Every minute
    setColorApi: "",
    offApi: "",
    onApi: "",
    startTime: "",
    endTime: "",
    lightType: "switch",
    statusColors: this.defaultColors,
    weekend: false,
    debug: false,
  };

  /**
   * Initialize the accessory registration
   *
   * @param homebridge
   * @param packageJSON
   * @param platformName
   */
  public static register(
    homebridge: API,
    packageJSON: any,
    platformName: string
  ) {
    console.log(
      `The ${packageJSON.name} plugin version is: ${packageJSON.version}. Installed on Homebridge version: ${homebridge.version}.`
    );

    this.api = homebridge;
    this.service = homebridge.hap.Service;
    this.characteristic = homebridge.hap.Characteristic;
    this.version = packageJSON.version;

    homebridge.registerAccessory(
      packageJSON.name,
      platformName,
      PresenceAccessory
    );
  }

  constructor(
    private log: Logger,
    options: AccessoryConfig,
    private api: API
  ) {
    // Overwrite the default config
    this.config = Object.assign({}, this.config, options);

    // Register new switch
    this.accessoryService = new PresenceAccessory.service.Switch(
      `Monitor Teams Presence - ${this.config.name}`,
      ""
    );
    this.accessoryService
      .getCharacteristic(PresenceAccessory.characteristic.On)
      .updateValue(false)
      .on("set", (value, callback) =>
        this.setStatus(Boolean(value), () => callback())
      );

    // Register reset button
    this.resetSwitch = new PresenceAccessory.service.Switch(
      `Reset Teams Authentication - ${this.config.name}`,
      "Reset"
    );
    this.resetSwitch
      .getCharacteristic(PresenceAccessory.characteristic.On)
      .updateValue(false)
      .on("set", (value, callback) =>
        this.reset(Boolean(value), () => callback())
      );

    // Register state switches
    this.switchOff = new PresenceAccessory.service.Switch(
      `Teams Offline - ${this.config.name}`,
      "Offline"
    );
    this.switchOff
      .getCharacteristic(PresenceAccessory.characteristic.On)
      .updateValue(false);

    this.switchBusy = new PresenceAccessory.service.Switch(
      `Teams Busy - ${this.config.name}`,
      "Busy"
    );
    this.switchBusy
      .getCharacteristic(PresenceAccessory.characteristic.On)
      .updateValue(false);

    this.switchAway = new PresenceAccessory.service.Switch(
      `Teams Away - ${this.config.name}`,
      "Away"
    );
    this.switchAway
      .getCharacteristic(PresenceAccessory.characteristic.On)
      .updateValue(false);

    this.switchAvailable = new PresenceAccessory.service.Switch(
      `Teams Available - ${this.config.name}`,
      "Available"
    );
    this.switchAvailable
      .getCharacteristic(PresenceAccessory.characteristic.On)
      .updateValue(false);

    this.switchDnD = new PresenceAccessory.service.Switch(
      `Teams Do Not Disturb - ${this.config.name}`,
      "DnD"
    );
    this.switchDnD
      .getCharacteristic(PresenceAccessory.characteristic.On)
      .updateValue(false);

    // Register custom switches if needed
    const otherStates = Object.keys(this.config.statusColors).filter(
      (status) =>
        status !== "available" &&
        status !== "away" &&
        status !== "busy" &&
        status !== "donotdisturb"
    );
    if (otherStates && otherStates.length > 0) {
      for (const state of otherStates) {
        this.activitySwitches[state.toLowerCase()] =
          new PresenceAccessory.service.Switch(
            `Teams ${state} - ${this.config.name}`,
            state
          );
        this.activitySwitches[state.toLowerCase()]
          .getCharacteristic(PresenceAccessory.characteristic.On)
          .updateValue(false);
      }
    }

    // Initialize the accessory
    this.init();
  }

  /**
   * Return the new accessory service
   */
  public getServices() {
    const informationService = new (
      PresenceAccessory.service as any
    ).AccessoryInformation();
    const characteristic = PresenceAccessory.characteristic;
    informationService
      .setCharacteristic(characteristic.Manufacturer, "asc6")
      .setCharacteristic(characteristic.Model, "Presence Indicator")
      .setCharacteristic(characteristic.SerialNumber, "PI_01")
      .setCharacteristic(
        characteristic.FirmwareRevision,
        PresenceAccessory.version
      );
    const otherSwitches = Object.keys(this.activitySwitches);
    return [
      informationService,
      this.accessoryService,
      this.resetSwitch,
      this.switchOff,
      this.switchDnD,
      this.switchBusy,
      this.switchAway,
      this.switchAvailable,
      ...otherSwitches.map((name) => this.activitySwitches[name]),
    ];
  }

  /**
   * Initialize the button
   */
  private async init() {
    const storePath = PresenceAccessory.api.user.persistPath();
    if (this.config.debug) {
      this.log.info(`Storage path: ${storePath}`);
    }
    this.storage = persist;
    await this.storage.init({
      dir: storePath,
      forgiveParseErrors: true,
    });

    if (this.config.monitorMode !== "manual") {
      this.accessoryService
        .getCharacteristic(PresenceAccessory.characteristic.On)
        .updateValue(true);
      this.setStatus(true, () => {});
    }
  }

  /**
   * Reset the persistent storage
   * @param on
   * @param callback
   */
  private reset = async (on: boolean, callback: () => void) => {
    this.log.info(
      `Triggered reset of the presence indicator cache. Status: ${on}.`
    );
    if (on) {
      this.auth?.removeToken(MSGRAPH_URL);

      this.accessoryService
        .getCharacteristic(PresenceAccessory.characteristic.On)
        .updateValue(this.config.monitorMode === "force");
      if (this.config.monitorMode !== "force" && this.timeoutIdx) {
        clearTimeout(this.timeoutIdx);
        this.timeoutIdx = undefined;
      }

      this.log.info(`Cleared the presence indicator cache.`);

      setTimeout(() => {
        this.resetSwitch
          .getCharacteristic(PresenceAccessory.characteristic.On)
          .updateValue(false);
      }, 3000);
    }

    callback();
  };

  /**
   * Set status event listener
   */
  private setStatus = (on: boolean, callback: () => void) => {
    if (on) {
      // Turned on
      this.auth = new Auth(
        this.config.tenantId,
        this.config.appId,
        this.storage
      );
      this.auth
        .ensureAccessToken(MSGRAPH_URL, this.log, this.config.debug)
        .then(async (accessToken) => {
          if (this.config.onApi) {
            await BusyLightService.get(
              this.config.onApi,
              this.log,
              this.config.debug
            );
          }

          if (accessToken) {
            this.log.info(`Access token acquired.`);
            this.presencePolling();
          }
        });
    } else {
      if (this.config.monitorMode === "force") {
        this.log.info(`Monitor is forced on; ignoring off request.`);
        this.accessoryService
          .getCharacteristic(PresenceAccessory.characteristic.On)
          .updateValue(true);
        callback();
        return;
      }

      // Turned off
      if (this.timeoutIdx) {
        clearTimeout(this.timeoutIdx);
        this.timeoutIdx = undefined;
      }
    }

    callback();
  };

  /**
   * Presence polling
   */
  private presencePolling = async () => {
    if (!this.isMonitorEnabled()) {
      this.timeoutIdx = undefined;
      return;
    }

    const auth = this.auth;
    if (!auth) {
      this.log.error(
        "Presence polling started before authentication was initialized."
      );
      return;
    }

    const accessToken = await auth.ensureAccessToken(
      MSGRAPH_URL,
      this.log,
      this.config.debug
    );
    if (accessToken) {
      const shouldFetch = this.shouldCheckPresence();

      if (shouldFetch) {
        const presence = await MsGraphService.get(
          `${MSGRAPH_URL}/${MSGRAPH_PRESENCE_PATH}`,
          accessToken,
          this.log,
          this.config.debug
        );
        if (presence && presence.availability) {
          const availability = this.getAvailability(presence.availability);
          const activity = presence.activity;
          let color =
            this.config.statusColors[activity] ??
            this.config.statusColors[availability.toLowerCase()];
          if (!color || (!color.red && !color.green && !color.blue)) {
            color = this.defaultColors[availability.toLowerCase()];
          }

          this.setSwitchState(availability, activity);

          if (this.config.setColorApi) {
            if (color) {
              await BusyLightService.post(
                this.config.setColorApi,
                color,
                this.log,
                this.config.debug
              );
            } else {
              this.log.warn(
                `No status color is configured for activity "${activity}" or availability "${availability}".`
              );
            }
          }
        }
      } else {
        this.setSwitchState(Availability.Offline, null);

        if (this.config.offApi) {
          await BusyLightService.get(
            this.config.offApi,
            this.log,
            this.config.debug
          );
        }
      }
    }

    if (this.isMonitorEnabled()) {
      this.timeoutIdx = setTimeout(() => {
        this.presencePolling();
      }, (this.config.interval > 0 ? this.config.interval : 1) * 60 * 1000);
    } else {
      this.timeoutIdx = undefined;
    }
  };

  /**
   * Turn the right state on/off of the state switches
   * @param availability
   */
  private setSwitchState(
    availability: Availability,
    activity: string | null
  ) {
    const characteristic = PresenceAccessory.characteristic.On;

    if (
      activity &&
      typeof this.activitySwitches[activity.toLowerCase()] !== "undefined"
    ) {
      for (const switchName of Object.keys(this.activitySwitches)) {
        const activitySwitch = this.activitySwitches[switchName];

        if (switchName === activity.toLowerCase()) {
          activitySwitch.getCharacteristic(characteristic).updateValue(true);
        } else {
          activitySwitch.getCharacteristic(characteristic).updateValue(false);
        }
      }

      this.switchAvailable.getCharacteristic(characteristic).updateValue(false);
      this.switchAway.getCharacteristic(characteristic).updateValue(false);
      this.switchBusy.getCharacteristic(characteristic).updateValue(false);
      this.switchOff.getCharacteristic(characteristic).updateValue(false);
      this.switchDnD.getCharacteristic(characteristic).updateValue(false);

      return;
    }

    this.switchAvailable
      .getCharacteristic(characteristic)
      .updateValue(availability === Availability.Available);
    this.switchAway
      .getCharacteristic(characteristic)
      .updateValue(availability === Availability.Away);
    this.switchBusy
      .getCharacteristic(characteristic)
      .updateValue(availability === Availability.Busy);
    this.switchDnD
      .getCharacteristic(characteristic)
      .updateValue(availability === Availability.DoNotDisturb);
    this.switchOff
      .getCharacteristic(characteristic)
      .updateValue(
        availability !== Availability.DoNotDisturb &&
          availability !== Availability.Busy &&
          availability !== Availability.Away &&
          availability !== Availability.Available
      );

    for (const switchName of Object.keys(this.activitySwitches)) {
      this.activitySwitches[switchName]
        .getCharacteristic(characteristic)
        .updateValue(false);
    }
  }

  /**
   * Retrieve the availability status
   *
   * @param presence
   */
  private getAvailability(presence: Availability) {
    switch (presence) {
      case Availability.Available:
      case Availability.AvailableIdle:
        return Availability.Available;
      case Availability.Away:
      case Availability.BeRightBack:
        return Availability.Away;
      case Availability.Busy:
      case Availability.BusyIdle:
        return Availability.Busy;
      case Availability.DoNotDisturb:
        return Availability.DoNotDisturb;
      case Availability.Offline:
      case Availability.PresenceUnknown:
      default:
        return Availability.Offline;
    }
  }

  /**
   * Should the accessory check the presence
   */
  private shouldCheckPresence() {
    // Check if switch is on or off
    const state = this.isMonitorEnabled();
    if (this.config.debug) {
      this.log.info(`Current accessory state is: ${JSON.stringify(state)}`);
    }
    if (!state) {
      return false;
    }

    const startTimeSplit = splitHours(this.config.startTime);
    const endTimeSplit = splitHours(this.config.endTime);
    if (this.config.debug) {
      this.log.info(`startTimeSplit: ${JSON.stringify(startTimeSplit)}.`);
      this.log.info(`endTimeSplit: ${JSON.stringify(endTimeSplit)}.`);
    }
    const crntDate = new Date();

    if (
      !this.config.weekend &&
      (crntDate.getDay() === 6 || crntDate.getDay() === 0)
    ) {
      if (this.config.debug) {
        this.log.info(`It's weekend, accessory will not set the busy light.`);
      }
      return false;
    }

    if (
      startTimeSplit &&
      (crntDate.getHours() < startTimeSplit.hour ||
        (crntDate.getHours() === startTimeSplit.hour &&
          crntDate.getMinutes() < startTimeSplit.minutes))
    ) {
      if (this.config.debug) {
        this.log.info(
          `Presence doesn't need to be checked, before working hours.`
        );
      }
      return false;
    }

    if (
      endTimeSplit &&
      (crntDate.getHours() > endTimeSplit.hour ||
        (crntDate.getHours() === endTimeSplit.hour &&
          crntDate.getMinutes() > endTimeSplit.minutes))
    ) {
      if (this.config.debug) {
        this.log.info(
          `Presence doesn't need to be checked, after working hours.`
        );
      }
      return false;
    }

    if (this.config.debug) {
      this.log.info(`Presence can be retrieved`);
    }
    return true;
  }

  private isMonitorEnabled(): boolean {
    return Boolean(
      (this.accessoryService.getCharacteristic(
        PresenceAccessory.characteristic.On
      ) as any).value
    );
  }
}
