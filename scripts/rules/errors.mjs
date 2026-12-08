/**
 * Error type shared by pure rules and Foundry services.
 * The UI translates `code` through `YAUS.Errors.<code>`.
 */
export class YausRuleError extends Error {
  /**
   * @param {string} code Stable localization key fragment.
   * @param {object} [data] Values interpolated into the localized message.
   */
  constructor(code, data = {}) {
    super(code);
    this.name = "YausRuleError";
    this.code = code;
    this.data = data;
  }
}
