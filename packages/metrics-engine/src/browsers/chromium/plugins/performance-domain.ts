import {
  type ChromiumMeasurePlugin,
} from '../../../types/observers.interfaces.js';

/**
 * Activates the `Performance.*` domain in CDP
 *
 * @param developmentTools client for CDP
 */
export const performanceDomainPlugin: ChromiumMeasurePlugin = async developmentTools => new Promise(resolve => {
  developmentTools.send('Performance.enable', error => {
    resolve(Boolean(error));
  });
});
