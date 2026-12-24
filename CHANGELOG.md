# Changelog

## [12/24/2026] 1.10.1

- Dependency updates
- Github workflow configuration

## [12/23/2026] 1.10.0

- Preserve refresh tokens when Microsoft omits a replacement and retain saved credentials after non-`invalid_grant` refresh failures.
- Improve authentication logging.
- The default behavior of the plugin is now "force" for always on auth checking.

## [12/19/2026] 1.9.0

- Added configurable startup and forced-on behavior for the main presence monitor switch
- The default behavior is now restart 

## [12/06/2026] 1.8.3

- Changed names for the presence monitors
- Clarified timing value unit

## [12/06/2026] 1.8.2

- Upgraded dependencies to address CVEs

## [05/12/2026] 1.8.1

- Forked for added Homebridge 2 compatibility and support for current Node.js releases.
- Added build preparation for Git-based installs.
- Renamed the forked package to `homebridge-presence-switch-msgraph-v2`.

## [04/12/2024] 1.8.0

- [#40](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/40): Added a reset button to clear the stored token

## [05/09/2021] 1.7.0

- [#18](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/18) - Added `tenantId` as an extra option to allow multi-tenant setups

## [04/02/2021] 1.6.1

- [#17](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/17) - Restart the authentication process on failure.

## [04/01/2021] 1.6.0

- [#11](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/11) - Easier activity configuration (implemented by [Ben Fysh](https://github.com/benfysh))

## [02/05/2021] 1.5.2

- [#14](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/14) - Fix issue with refresh token on error

## [01/29/2021] 1.5.1

- [#10](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/10) - Fix lowercase issue on activity
- [#12](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/12) - Improvement on the presist auth

## [01/25/2021] 1.5.0

- [#1](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/1) - Persist auth during reboot or when turning the switch on/off
- [#10](https://github.com/estruyf/homebridge-presence-switch-msgraph/issues/10) - Add activity as an option to be used for setting the state

## [01/11/2021] 1.4.1

- Fix for being able to lower the polling refresh under 1 minute

## [12/12/2020] 1.4.0

- Updated the `beta` API to `v1.0` API endpoint

## [11/01/2020] 1.3.0

- Added presence indicator switches for `HomeKit` automation: offline, away, busy, do not disturb, available
- The API config properties `setColorApi`, `offApi`, and `onApi` are now optional
- Added `DoNotDisturb` status color

## [10/01/2020] 1.2.3

- Fix for when MSGraph timeout

## [04/18/2020] 1.2.2

- Removed `hap-nodejs` reference in PresenceAccessory

## [04/14/2020] 1.2.1

- Remove the `hap-nodejs` dependency

## [04/14/2020] 1.2.0

- Moved the start-up for the device flow to when the button gets activated

## [04/09/2020] 1.1.0

- Config schema changed to support forms

## [04/07/2020] 1.0.4

- Added access token logging

## [04/06/2020] 1.0.3

- Added extra debug logging

## [04/06/2020] 1.0.2

- Fix for `authCtx` which is `undefined`

## [04/05/2020] 1.0.1

- Fix debug output

## [04/05/2020] 1.0.0

- Initial version
