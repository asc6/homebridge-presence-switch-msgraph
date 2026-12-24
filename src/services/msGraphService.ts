import { Availability, Logger, Presence } from '../models';

function isAvailability(value: unknown): value is Availability {
  return (
    typeof value === 'string' &&
    Object.values(Availability).some((availability) => availability === value)
  );
}

function isPresence(value: unknown): value is Presence {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const presence = value as Record<string, unknown>;
  return (
    typeof presence.id === 'string' &&
    isAvailability(presence.availability) &&
    typeof presence.activity === 'string'
  );
}

export class MsGraphService {
  
  /**
   * Perform a get request against the MS Graph
   * 
   * @param url 
   * @param accessToken 
   */
  public static async get(
    url: string,
    accessToken: string,
    log: Logger,
    debug: boolean = false
  ): Promise<Presence | null> {
    try {
      if (debug) {
        log.info(`Calling the MS Graph.`);
      }
  
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `application/json`,
          'Accept': `application/json`
        }
      });

      if (!response.ok) {
        throw new Error(
          `Microsoft Graph request failed with status ${response.status} ${response.statusText}.`
        );
      }

      const data: unknown = await response.json();
      if (!isPresence(data)) {
        throw new Error('Microsoft Graph returned an invalid presence response.');
      }

      if (debug) {
        log.info(`MS Graph response: ${JSON.stringify(data)}`);
      }

      return data;
    } catch (error) {
      log.warn(`Something failed while calling the MSGraph`);
      log.warn(error instanceof Error ? error.message : String(error));
      return null;
    }
  }
}